// Access to the Supabase of this computer for the tests: its addresses and keys, accounts already confirmed,
// and SQL as administrator. Never used against a hosted project.

import { execFileSync, spawnSync } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';

const DB = 'supabase_db_mapa-final-web';

// { url, key, secret, mail }, or null if it is not running.
export function localServer() {
  const run = spawnSync('npx supabase status --output json', { encoding: 'utf8', shell: true });
  try {
    const s = JSON.parse(run.stdout.slice(run.stdout.indexOf('{')));
    if (!s.API_URL || !s.PUBLISHABLE_KEY) return null;
    return { url: s.API_URL, key: s.PUBLISHABLE_KEY, secret: s.SECRET_KEY, mail: s.MAILPIT_URL ?? s.INBUCKET_URL };
  } catch {
    return null;
  }
}

export const sql = (text) =>
  execFileSync('docker', ['exec', '-i', DB, 'psql', '-U', 'postgres', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-qtA'], { input: text, encoding: 'utf8' }).trim();

const options = { auth: { persistSession: false, autoRefreshToken: false } };
export const visitor = (server) => createClient(server.url, server.key, options);
export const PASSWORD = 'una-clave-larga';

let made = 0;
// A new confirmed account, logged in with the public key like anybody: { client, id, email }.
export async function newAccount(server) {
  const email = `t${process.pid}-${Date.now()}-${++made}@example.test`;
  const admin = createClient(server.url, server.secret, options);
  const created = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true });
  if (created.error) throw created.error;
  const client = visitor(server);
  const { error } = await client.auth.signInWithPassword({ email, password: PASSWORD });
  if (error) throw error;
  return { client, id: created.data.user.id, email };
}
