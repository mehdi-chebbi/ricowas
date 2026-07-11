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

/**
 * Parse a human duration string ("15m", "7d", "1h", "30s") into milliseconds.
 * Used to keep cookie maxAge and JWT exp derived from the same env var.
 */
export function parseDurationToMs(input: string): number {
  const match = input.trim().match(/^(\d+)\s*(s|m|h|d|w)$/i);
  if (!match) {
    throw new Error(`Invalid duration format: "${input}". Expected e.g. "15m", "7d", "1h".`);
  }

  const num = parseInt(match[1], 10);
  const unit = match[2].toLowerCase();

  const multipliers: Record<string, number> = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
    w: 7 * 24 * 60 * 60 * 1000,
  };

  return num * multipliers[unit];
}