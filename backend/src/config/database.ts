import { Pool, PoolConfig } from 'pg';
import { env } from './env.js';

const poolConfig: PoolConfig = {
  connectionString: env.DATABASE_URL,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
};

if (env.NODE_ENV === 'development') {
  poolConfig.ssl = false;
}

export const pool = new Pool(poolConfig);

pool.on('error', (err) => {
  console.error('Unexpected error on idle database client:', err);
  process.exit(-1);
});

/**
 * Execute a parameterized query and return all rows.
 */
export async function query<T>(sql: string, params?: unknown[]): Promise<T[]> {
  const result = await pool.query(sql, params);
  return result.rows as T[];
}

/**
 * Execute a parameterized query and return the first row, or null.
 */
export async function queryOne<T>(sql: string, params?: unknown[]): Promise<T | null> {
  const result = await pool.query(sql, params);
  return (result.rows[0] as T) ?? null;
}

/**
 * Ensure all required tables exist. Safe to call on every startup.
 * Uses simple CREATE TABLE IF NOT EXISTS (no ALTERs — DB can be dropped and recreated).
 */
export async function initializeSchema(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id                  SERIAL PRIMARY KEY,
      name                TEXT NOT NULL DEFAULT '',
      email               TEXT UNIQUE NOT NULL,
      password_hash       TEXT NOT NULL,
      role                TEXT NOT NULL DEFAULT 'viewer' CHECK(role IN ('admin','viewer','submitter')),
      entity_code         TEXT,
      country             TEXT,
      must_change_password BOOLEAN NOT NULL DEFAULT true,
      is_active           BOOLEAN NOT NULL DEFAULT true,
      failed_login_attempts INTEGER NOT NULL DEFAULT 0,
      locked_until        TIMESTAMPTZ,
      created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      last_login          TIMESTAMPTZ
    );

    CREATE TABLE IF NOT EXISTS user_refresh_tokens (
      id          SERIAL PRIMARY KEY,
      user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash  TEXT NOT NULL,
      expires_at  TIMESTAMPTZ NOT NULL,
      revoked     BOOLEAN NOT NULL DEFAULT false,
      created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_refresh_token_lookup
      ON user_refresh_tokens(user_id, token_hash, expires_at);

    CREATE TABLE IF NOT EXISTS no_requests (
      id                  SERIAL PRIMARY KEY,
      submitter_user_id   INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      submitter_name      TEXT NOT NULL,
      reference_no        TEXT NOT NULL,
      date_of_submission  DATE NOT NULL,
      status              TEXT NOT NULL DEFAULT 'pending'
                          CHECK(status IN ('pending','under_review','approved','rejected','resubmission_required')),
      date_of_approbation DATE,
      title               TEXT NOT NULL,
      activities          TEXT,
      budget_demanded     NUMERIC(15,2),
      documents           TEXT[] NOT NULL DEFAULT '{}',
      comments            TEXT,
      created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_no_requests_submitter
      ON no_requests(submitter_user_id);
    CREATE INDEX IF NOT EXISTS idx_no_requests_status
      ON no_requests(status);
    CREATE INDEX IF NOT EXISTS idx_no_requests_reference
      ON no_requests(reference_no);

    -- ─── Status history (audit trail + enables resubmission-rate stats) ──────
    CREATE TABLE IF NOT EXISTS no_request_status_history (
      id                  SERIAL PRIMARY KEY,
      no_request_id       INTEGER NOT NULL REFERENCES no_requests(id) ON DELETE CASCADE,
      from_status         TEXT NOT NULL,
      to_status           TEXT NOT NULL,
      changed_by_user_id  INTEGER REFERENCES users(id) ON DELETE SET NULL,
      comment             TEXT,
      created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_status_history_request
      ON no_request_status_history(no_request_id);
    CREATE INDEX IF NOT EXISTS idx_status_history_to_status
      ON no_request_status_history(to_status);

    -- ─── users.updated_at trigger (auto-maintained on UPDATE) ───────────────
    -- Function is idempotent (CREATE OR REPLACE); trigger is DROP+CREATE.
    CREATE OR REPLACE FUNCTION set_updated_at() RETURNS TRIGGER AS $$
    BEGIN
      NEW.updated_at = NOW();
      RETURN NEW;
    END;
    $$ LANGUAGE plpgsql;

    DROP TRIGGER IF EXISTS users_set_updated_at ON users;
    CREATE TRIGGER users_set_updated_at
      BEFORE UPDATE ON users
      FOR EACH ROW EXECUTE FUNCTION set_updated_at();

    -- ─── Backfill columns for existing databases ────────────────────────────
    DO $$ BEGIN
      IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                     WHERE table_name = 'users' AND column_name = 'failed_login_attempts') THEN
        ALTER TABLE users ADD COLUMN failed_login_attempts INTEGER NOT NULL DEFAULT 0;
      END IF;
      IF NOT EXISTS (SELECT 1 FROM information_schema.columns
                     WHERE table_name = 'users' AND column_name = 'locked_until') THEN
        ALTER TABLE users ADD COLUMN locked_until TIMESTAMPTZ;
      END IF;
    END $$;

    -- ─── Vector extension for RAG embeddings ────────────────────────────
    CREATE EXTENSION IF NOT EXISTS vector;

    CREATE TABLE IF NOT EXISTS document_embeddings (
      id SERIAL PRIMARY KEY,
      no_request_id INTEGER NOT NULL REFERENCES no_requests(id) ON DELETE CASCADE,
      document_path TEXT NOT NULL,
      chunk_index INTEGER NOT NULL,
      content TEXT NOT NULL,
      embedding vector(1024),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_doc_embeddings_no_request
      ON document_embeddings(no_request_id);
    CREATE INDEX IF NOT EXISTS idx_doc_embeddings_vector
      ON document_embeddings USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100);
  `);
}