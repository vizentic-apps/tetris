import 'server-only';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { randomBytes, scrypt as scryptCb, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { query, one } from './db';

const scrypt = promisify(scryptCb);
const COOKIE = 'cl_session';
const SESSION_DAYS = 7;
const sha256 = (s) => createHash('sha256').update(s).digest('hex');

export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, 64);
  return `scrypt$${salt.toString('hex')}$${key.toString('hex')}`;
}

export async function verifyPassword(password, stored) {
  const [scheme, saltHex, keyHex] = String(stored).split('$');
  if (scheme !== 'scrypt' || !saltHex || !keyHex) return false;
  const expected = Buffer.from(keyHex, 'hex');
  const actual = await scrypt(password, Buffer.from(saltHex, 'hex'), expected.length);
  return timingSafeEqual(actual, expected);
}

// First start: create the admin account from ADMIN_USERNAME / ADMIN_PASSWORD if no user exists.
async function ensureAdmin() {
  const { n } = await one('select count(*)::int n from ta_users');
  if (n > 0) return;
  const username = process.env.ADMIN_USERNAME;
  const password = process.env.ADMIN_PASSWORD;
  if (!username || !password || password.length < 12) return;
  const org = await one('select id from ta_organizations order by id limit 1');
  await query(
    `insert into ta_users (org_id, username, full_name, password_hash, roles, is_admin)
     values ($1, $2, $2, $3, '{admin}', true) on conflict (username) do nothing`,
    [org.id, username, await hashPassword(password)],
  );
}

export async function login(username, password) {
  await ensureAdmin();
  const user = await one('select id, password_hash, active from ta_users where username = $1', [username]);
  // Always run a hash comparison so response time doesn't reveal whether the user exists.
  const ok = await verifyPassword(password, user?.password_hash ?? 'scrypt$00$00');
  if (!user || !user.active || !ok) return false;
  const token = randomBytes(32).toString('base64url');
  await query(
    `insert into ta_sessions (token_sha256, user_id, expires_at) values ($1, $2, now() + interval '${SESSION_DAYS} days')`,
    [sha256(token), user.id],
  );
  await query("delete from ta_sessions where expires_at < now()");
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: 'lax', path: '/',
    secure: process.env.COOKIE_SECURE === 'true',
    maxAge: SESSION_DAYS * 86400,
  });
  return true;
}

export async function logout() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await query('delete from ta_sessions where token_sha256 = $1', [sha256(token)]);
  jar.delete(COOKIE);
}

export async function currentUser() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  return one(
    `select u.id, u.org_id, u.username, u.full_name, u.is_admin
       from ta_sessions s join ta_users u on u.id = s.user_id
      where s.token_sha256 = $1 and s.expires_at > now() and u.active`,
    [sha256(token)],
  );
}

export async function requireUser() {
  const user = await currentUser();
  if (!user) redirect('/login');
  return user;
}

export async function audit(user, action, entityType, entityId, detail = {}) {
  await query(
    `insert into ta_audit_log (org_id, actor_type, actor_id, action, entity_type, entity_id, detail)
     values ($1, 'human', $2, $3, $4, $5, $6)`,
    [user.org_id, user.username, action, entityType, String(entityId), detail],
  );
}
