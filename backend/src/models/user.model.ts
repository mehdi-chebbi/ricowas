import { query, queryOne, pool } from '../config/database.js';
import type { User, UserWithHash, UserRole } from '../types/user.js';

export class UserModel {
  /** Find a user by email (includes password_hash — use ONLY for auth checks). */
  static async findByEmail(email: string): Promise<UserWithHash | null> {
    return queryOne<UserWithHash>(
      `SELECT id, name, email, password_hash, role, entity_code, country,
              must_change_password, is_active, created_at, last_login,
              failed_login_attempts, locked_until
       FROM users
       WHERE email = $1 AND is_active = true`,
      [email],
    );
  }

  /** Find a user by ID, including password_hash (use ONLY for auth checks like change-password). */
  static async findByIdWithHash(id: number): Promise<UserWithHash | null> {
    return queryOne<UserWithHash>(
      `SELECT id, name, email, password_hash, role, entity_code, country,
              must_change_password, is_active, created_at, last_login,
              failed_login_attempts, locked_until
       FROM users
       WHERE id = $1`,
      [id],
    );
  }

  /** Find a user by ID (safe — no password_hash). */
  static async findById(id: number): Promise<User | null> {
    return queryOne<User>(
      `SELECT id, name, email, role, entity_code, country,
              must_change_password, is_active,
              failed_login_attempts, locked_until,
              created_at, last_login
       FROM users
       WHERE id = $1`,
      [id],
    );
  }

  /** List all users (admin view). */
  static async findAll(): Promise<User[]> {
    return query<User>(
      `SELECT id, name, email, role, entity_code, country,
              must_change_password, is_active,
              failed_login_attempts, locked_until,
              created_at, last_login
       FROM users
       ORDER BY id`,
    );
  }

  /** Create a new user. Returns the created user (no password_hash). */
  static async create(
    name: string,
    email: string,
    passwordHash: string,
    role: UserRole,
    mustChangePassword: boolean,
    entityCode: string | null = null,
    country: string | null = null,
  ): Promise<User> {
    const rows = await query<User>(
      `INSERT INTO users (name, email, password_hash, role, must_change_password, entity_code, country)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, name, email, role, entity_code, country,
                 must_change_password, is_active,
                 failed_login_attempts, locked_until,
                 created_at, last_login`,
      [name, email, passwordHash, role, mustChangePassword, entityCode, country],
    );
    return rows[0];
  }

  /** Update a user's role. */
  static async updateRole(id: number, role: UserRole): Promise<void> {
    await query('UPDATE users SET role = $1 WHERE id = $2', [role, id]);
  }

  /** Update password hash. */
  static async updatePassword(id: number, passwordHash: string, mustChangePassword: boolean): Promise<void> {
    await query(
      'UPDATE users SET password_hash = $1, must_change_password = $2 WHERE id = $3',
      [passwordHash, mustChangePassword, id],
    );
  }

  /** Update last_login timestamp. */
  static async updateLastLogin(id: number): Promise<void> {
    await query('UPDATE users SET last_login = NOW() WHERE id = $1', [id]);
  }

  /** Soft-delete a user (set is_active = false). */
  static async deactivate(id: number): Promise<void> {
    await query('UPDATE users SET is_active = false WHERE id = $1', [id]);
  }

  /** Permanently delete a user. Returns false if user has linked NO requests. Transactional. */
  static async permanentDelete(id: number): Promise<boolean> {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const result = await client.query<{ count: string }>(
        'SELECT COUNT(*) as count FROM no_requests WHERE submitter_user_id = $1',
        [id],
      );
      if (parseInt(result.rows[0].count, 10) > 0) {
        await client.query('ROLLBACK');
        return false;
      }

      await client.query('DELETE FROM user_refresh_tokens WHERE user_id = $1', [id]);
      await client.query('DELETE FROM users WHERE id = $1', [id]);

      await client.query('COMMIT');
      return true;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /** Count admins. */
  static async countAdmins(): Promise<number> {
    const rows = await query<{ count: string }>(
      "SELECT COUNT(*) as count FROM users WHERE role = 'admin' AND is_active = true",
    );
    return parseInt(rows[0].count, 10);
  }

  /** Check if an email already exists (all users, including deactivated). */
  static async emailExists(email: string): Promise<boolean> {
    const rows = await query<{ count: string }>(
      'SELECT COUNT(*) as count FROM users WHERE email = $1',
      [email],
    );
    return parseInt(rows[0].count, 10) > 0;
  }

  /** Find refresh token record. */
  static async findRefreshToken(userId: number, token: string): Promise<boolean> {
    const rows = await query<{ count: string }>(
      'SELECT COUNT(*) as count FROM user_refresh_tokens WHERE user_id = $1 AND token_hash = $2 AND revoked = false AND expires_at > NOW()',
      [userId, token],
    );
    return parseInt(rows[0].count, 10) > 0;
  }

  /** Store a new refresh token. */
  static async storeRefreshToken(userId: number, tokenHash: string, expiresAt: Date): Promise<void> {
    await query(
      'INSERT INTO user_refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)',
      [userId, tokenHash, expiresAt],
    );
  }

  /** Revoke a specific refresh token. */
  static async revokeRefreshToken(userId: number, token: string): Promise<void> {
    await query(
      'UPDATE user_refresh_tokens SET revoked = true WHERE user_id = $1 AND token_hash = $2',
      [userId, token],
    );
  }

  /** Revoke ALL refresh tokens for a user (e.g. on password change). */
  static async revokeAllRefreshTokens(userId: number): Promise<void> {
    await query(
      'UPDATE user_refresh_tokens SET revoked = true WHERE user_id = $1',
      [userId],
    );
  }

  /** Increment failed login attempts and optionally lock the account. */
  static async incrementFailedLogin(id: number, lockUntil: Date | null): Promise<void> {
    await query(
      'UPDATE users SET failed_login_attempts = failed_login_attempts + 1, locked_until = $2 WHERE id = $1',
      [id, lockUntil],
    );
  }

  /** Reset failed login attempts and clear lock on successful login. */
  static async resetFailedLogin(id: number): Promise<void> {
    await query(
      'UPDATE users SET failed_login_attempts = 0, locked_until = NULL WHERE id = $1',
      [id],
    );
  }

  /** Clean up expired refresh tokens. */
  static async cleanupExpiredTokens(): Promise<void> {
    await query('DELETE FROM user_refresh_tokens WHERE expires_at < NOW()');
  }
}