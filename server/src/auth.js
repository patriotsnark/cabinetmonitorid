import { randomBytes, scrypt as _scrypt, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { one, q, ApiError } from './db.js';
import { config } from './config.js';
const scrypt = promisify(_scrypt);
const sha = (s) => createHash('sha256').update(s).digest('hex');

export async function hashPassword(pw) {
  if (typeof pw !== 'string' || pw.length < 12) throw new ApiError(400, 'password_too_short');
  const salt = randomBytes(16);
  const key = await scrypt(pw, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 96 * 1024 * 1024 });
  return `s1$${salt.toString('base64')}$${key.toString('base64')}`;
}
export async function checkPassword(pw, stored) {
  const [, salt, key] = stored.split('$');
  const got = await scrypt(String(pw), Buffer.from(salt, 'base64'), 64, { N: 32768, r: 8, p: 1, maxmem: 96 * 1024 * 1024 });
  return timingSafeEqual(got, Buffer.from(key, 'base64'));
}
const DUMMY = await hashPassword(randomBytes(12).toString('hex'));

export async function login(email, password) {
  const u = await one('SELECT * FROM users WHERE email = lower($1) AND active', [String(email || '')]);
  const ok = await checkPassword(password ?? '', u?.password_hash ?? DUMMY); // same cost for unknown emails
  if (!u || !ok) throw new ApiError(401, 'bad_credentials');
  return { user: u, ...(await openSession(u.id)) };
}
export async function openSession(userId) {
  const token = randomBytes(32).toString('base64url'), csrf = randomBytes(24).toString('base64url');
  await q("INSERT INTO sessions (token_hash,user_id,csrf,expires_at) VALUES ($1,$2,$3, now() + make_interval(hours => $4))", [sha(token), userId, csrf, config.sessionHours]);
  await q('UPDATE users SET last_login = now() WHERE id = $1', [userId]);
  await q('DELETE FROM sessions WHERE expires_at < now()');
  return { token, csrf };
}
export const closeSession = (token) => q('DELETE FROM sessions WHERE token_hash = $1', [sha(token)]);
export async function sessionUser(token) {
  if (!token) return null;
  return one(`SELECT u.id, u.email, u.name, u.role, u.must_change_password, s.csrf
    FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = $1 AND s.expires_at > now() AND u.active`, [sha(token)]);
}

// analyst records evidence, verifier reviews and publishes, admin manages everything.
const CAN = {
  edit: ['admin', 'analyst'],
  review: ['admin', 'verifier'],
  admin: ['admin'],
  any: ['admin', 'analyst', 'verifier'],
};
export const allowed = (user, cap) => CAN[cap].includes(user.role);
