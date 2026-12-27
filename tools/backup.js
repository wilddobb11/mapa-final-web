// Backups of the project of the accounts, with its roles and images. `npm run backup` saves one in a folder outside
// the repository and removes those older than 30 days; `npm run backup:restore -- <folder> [project]` puts one back in
// an empty project. By default, the Supabase of this computer; a hosted one, with `.env.backup.local`
// (docs/server.md). It uses the PostgreSQL tools of the local server, which has to be running.
//
// A backup holds the emails, the encrypted passwords and everything the accounts have: it is to be kept private.

import { execFileSync } from 'node:child_process';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { parseEnv } from 'node:util';
import { createClient } from '@supabase/supabase-js';
import { localServer } from '../supabase/tests/server.js';

const FOLDER = process.env.BACKUP_FOLDER ?? join(homedir(), 'constelarol-backups');
const HOSTED = '.env.backup.local';
const KEEP_DAYS = 30; // what the privacy page says
const NAME = /^(\d{4}-\d\d-\d\d)_\d\d-\d\d-\d\d [\w-]+$/;
const TABLES = ['auth.users', 'auth.identities', 'public.settings', 'public.plans', 'public.accounts', 'public.roles', 'public.images'];
const ALWAYS = '-X -v ON_ERROR_STOP=1';

const stop = (text) => {
  console.error(text);
  process.exit(1);
};

// { name, db, files }: the hosted project when it is asked for and has its file, or that of this computer.
function project(hosted) {
  let place = { name: 'local', db: 'postgresql://postgres:postgres@127.0.0.1:5432/postgres' };
  if (hosted) {
    const env = existsSync(HOSTED) ? parseEnv(readFileSync(HOSTED, 'utf8')) : {};
    const { BACKUP_URL: url, BACKUP_SECRET: secret, BACKUP_DB_URL: db } = env;
    if (!url || !secret || !db) stop(`${HOSTED} needs BACKUP_URL, BACKUP_SECRET and BACKUP_DB_URL to reach "${hosted}"`);
    const name = new URL(url).hostname.split('.')[0];
    if (hosted !== name || !db.includes(name)) stop(`${HOSTED} is not of the project "${hosted}"`);
    place = { name, db, url, secret };
  } else {
    const server = localServer();
    if (!server) stop('The local server is not running: npm run server');
    Object.assign(place, { url: server.url, secret: server.secret });
  }
  return { ...place, files: createClient(place.url, place.secret, { auth: { persistSession: false } }).storage.from('images') };
}

// Runs a tool of PostgreSQL. The address, with its password, goes in the environment, not in the command.
const tool = (db, command, options) =>
  execFileSync('docker', ['exec', '-i', '-e', 'DB_URL', 'supabase_db_mapa-final-web', 'sh', '-c', command], { env: { ...process.env, DB_URL: db }, stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 2 ** 28, ...options });
const ask = (db, sql) => tool(db, `psql "$DB_URL" ${ALWAYS} -qtA`, { input: sql, stdio: ['pipe', 'pipe', 'inherit'] }).toString().trim();
const COUNTS = `select json_build_object('accounts', (select count(*) from public.accounts), 'roles', (select count(*) from public.roles))`;

// Does `work` with each of the list, a few at a time.
async function each(list, work) {
  const left = [...list];
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (left.length) await work(left.shift());
  }));
}

async function save(hosted) {
  const { name, db, files } = project(hosted);
  const stamp = new Date().toISOString().slice(0, 19).replace('T', '_').replaceAll(':', '-');
  const folder = join(FOLDER, `${stamp} ${name}`);
  const part = `${folder}.part`; // renamed when it is whole
  mkdirSync(join(part, 'images'), { recursive: true });
  const out = openSync(join(part, 'data.sql'), 'w');
  tool(db, `pg_dump "$DB_URL" --data-only ${TABLES.map((t) => `-t ${t}`).join(' ')}`, { stdio: ['ignore', out, 'inherit'] });
  closeSync(out);
  // Only those of a role: what is left behind is not worth keeping.
  const names = JSON.parse(ask(db, `select coalesce(json_agg(o.name), '[]') from storage.objects o join public.roles r
    on r.owner::text = split_part(o.name, '/', 1) and r.id::text = split_part(o.name, '/', 2) where o.bucket_id = 'images'`));
  const lost = [];
  await each(names, async (path) => {
    const { data, error } = await files.download(path);
    if (error) return void lost.push(`${path}: ${error.message}`);
    mkdirSync(dirname(join(part, 'images', path)), { recursive: true });
    writeFileSync(join(part, 'images', path), Buffer.from(await data.arrayBuffer()));
  });
  const about = { project: name, date: new Date().toISOString(), ...JSON.parse(ask(db, COUNTS)), images: names.length - lost.length };
  writeFileSync(join(part, 'about.json'), JSON.stringify(about, null, 2));
  renameSync(part, folder);
  console.log(`${folder}\n${about.accounts} accounts, ${about.roles} roles, ${about.images} images`);
  if (lost.length) stop(`Not saved (deleted meanwhile, or a failure: run it again):\n${lost.join('\n')}`);
  for (const old of readdirSync(FOLDER)) {
    const date = NAME.exec(old)?.[1];
    if (date && Date.now() - Date.parse(date) > KEEP_DAYS * 864e5) rmSync(join(FOLDER, old), { recursive: true });
  }
}

async function restore(folder, hosted) {
  if (!folder || !existsSync(join(folder, 'about.json'))) stop('Say the folder of a whole backup');
  const { name, db, files } = project(hosted);
  if (ask(db, 'select (select count(*) from auth.users) + (select count(*) from public.roles)') !== '0') stop(`The project "${name}" is not empty`);
  const about = JSON.parse(readFileSync(join(folder, 'about.json'), 'utf8'));
  // The images first: they can be put again if it is cut, and the roles only enter in an empty project.
  const root = join(folder, 'images');
  const paths = readdirSync(root, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name));
  if (paths.length !== about.images) stop(`The backup has ${paths.length} images and should have ${about.images}`);
  await each(paths, async (path) => {
    const bytes = readFileSync(path);
    const type = bytes[0] === 0x89 ? 'image/png' : 'image/webp'; // the only two there can be
    const { error } = await files.upload(path.slice(root.length + 1).replaceAll('\\', '/'), bytes, { contentType: type, upsert: true });
    if (error) stop(`${path}: ${error.message}`);
  });
  // Without the triggers: the one of a new user would make its account again.
  const before = 'set session_replication_role = replica;\ntruncate public.settings, public.plans cascade;\n';
  tool(db, `psql "$DB_URL" ${ALWAYS} -q --single-transaction`, { input: Buffer.concat([Buffer.from(before), readFileSync(join(folder, 'data.sql'))]), stdio: ['pipe', 'ignore', 'inherit'] });
  const now = JSON.parse(ask(db, COUNTS));
  if (now.accounts !== about.accounts || now.roles !== about.roles) stop(`It should have ${about.accounts} accounts and ${about.roles} roles, and has ${now.accounts} and ${now.roles}`);
  console.log(`${now.accounts} accounts, ${now.roles} roles and ${paths.length} images are back in "${name}"`);
}

const [action, ...rest] = process.argv.slice(2);
if (action === 'restore') await restore(...rest);
else await save(action);
