/**
 * Seed script — creates 3 demo users (one per role) with pre-hashed passwords.
 *
 * Usage (after `docker compose up -d`):
 *   docker compose exec backend bun run seed.js
 *
 * Passwords are pre-hashed so `must_change_password` is set to false.
 */

import bcrypt from 'bcrypt';
import { pool } from './src/config/database.js';
import { initializeSchema } from './src/config/database.js';

const SALT_ROUNDS = 12;

const SEED_USERS = [
  {
    name: 'Admin Ricowas',
    email: 'admin@ricowas.org',
    password: 'Admin@2025!',
    role: 'admin',
    entity_code: null,
    country: null,
  },
  {
    name: 'Lecteur Demo',
    email: 'viewer@ricowas.org',
    password: 'Viewer@2025!',
    role: 'viewer',
    entity_code: null,
    country: null,
  },
  {
    name: 'Soumetteur Demo',
    email: 'submitter@ricowas.org',
    password: 'Submitter@2025!',
    role: 'submitter',
    entity_code: 'DEMO-001',
    country: 'Burkina Faso',
  },
];

async function seed() {
  console.log('🔌 Connecting to database…');
  await initializeSchema();
  console.log('✅ Schema initialized.');

  for (const u of SEED_USERS) {
    // Check if already exists
    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [u.email]);
    if (existing.rows.length > 0) {
      console.log(`⏭️  Skipping ${u.email} (already exists)`);
      continue;
    }

    const hash = await bcrypt.hash(u.password, SALT_ROUNDS);
    await pool.query(
      'INSERT INTO users (name, email, password_hash, role, must_change_password, entity_code, country) VALUES ($1, $2, $3, $4, $5, $6, $7)',
      [u.name, u.email, hash, u.role, false, u.entity_code, u.country],
    );
    console.log(`✅ Created ${u.role} → ${u.email}  (${u.password})`);
  }

  await pool.end();
  console.log('\n🎉 Seeding complete.');
}

seed().catch((err) => {
  console.error('❌ Seed failed:', err);
  process.exit(1);
});