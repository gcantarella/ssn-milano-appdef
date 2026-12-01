import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'crypto';

export function formatDisplayName(value: string) {
  return value.trim().replace(/\s+/g, ' ');
}

export function normalizeName(value: string) {
  return formatDisplayName(value).toLowerCase();
}

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

export function verifyPassword(password: string, salt: string, hash: string) {
  const supplied = scryptSync(password, salt, 64);
  const stored = Buffer.from(hash, 'hex');
  return stored.length === supplied.length && timingSafeEqual(stored, supplied);
}

export function createSessionToken() {
  return randomBytes(32).toString('base64url');
}

export function hashSessionToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export function passwordPolicy(password: string) {
  if (password.length < 10) return 'La password deve contenere almeno 10 caratteri.';
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
    return 'La password deve contenere maiuscole, minuscole e un numero.';
  }
  return null;
}

export function getClientIp(req: Request) {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.headers.get('x-real-ip') || null;
}
