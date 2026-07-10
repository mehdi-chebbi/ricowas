import crypto from 'node:crypto';

/**
 * Hash a token for DB storage (SHA-256).
 * We never store raw tokens in the DB.
 */
export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

/**
 * Generate a random hex string.
 */
export function randomHex(bytes: number = 32): string {
  return crypto.randomBytes(bytes).toString('hex');
}