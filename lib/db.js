import 'server-only';
import pg from 'pg';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const pool = globalThis.__pgPool ??= new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
});

let ready;
// Applies db/app.sql (idempotent) once per process before the first query.
function migrate() {
  ready ??= readFile(path.join(process.cwd(), 'db', 'app.sql'), 'utf8')
    .then((sql) => pool.query(sql))
    .catch((err) => { ready = undefined; throw err; });
  return ready;
}

export async function query(text, params) {
  await migrate();
  const { rows } = await pool.query(text, params);
  return rows;
}

export async function one(text, params) {
  return (await query(text, params))[0] ?? null;
}

export async function tx(fn) {
  await migrate();
  const client = await pool.connect();
  try {
    await client.query('begin');
    const result = await fn((text, params) => client.query(text, params).then((r) => r.rows));
    await client.query('commit');
    return result;
  } catch (err) {
    await client.query('rollback');
    throw err;
  } finally {
    client.release();
  }
}
