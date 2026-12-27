// What goes beside the built page: the texts of pages/, and for the real one (`--mode production-site`) its headers
// and, apart, the page of the check against robots. Used by vite.config.js.

import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';

const SITE = 'production-site';
const NEEDED = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_KEY', 'VITE_PAGE_URL', 'VITE_CHECK_URL', 'VITE_CHECK_KEY', 'VITE_OWNER', 'VITE_ADDRESS', 'VITE_CONTACT', 'VITE_DATA_PLACE'];
const PROGRAM = 'https://friends.local'; // the page inside the Windows program

const COMMON = `  X-Content-Type-Options: nosniff
  Strict-Transport-Security: max-age=31536000
  Permissions-Policy: camera=(), microphone=(), geolocation=()
  Cache-Control: no-cache`;
const PAGE_HEADERS = `/*
  Content-Security-Policy: frame-ancestors 'none'
  Referrer-Policy: no-referrer
${COMMON}
`;
const checkHeaders = (page) => `/*
  Content-Security-Policy: frame-ancestors ${new URL(page).origin} ${PROGRAM}
${COMMON}
`;

// The values of the real page come only from its own file: one missing must not be filled with that of tests.
function checkSite() {
  const files = ['.env.production-site', '.env.production-site.local']; // the second is not in the repository
  const own = Object.assign({}, ...files.filter(existsSync).map((file) => parseEnv(readFileSync(file, 'utf8'))));
  for (const name of NEEDED) if (process.env[name] !== undefined) own[name] = process.env[name];
  const missing = NEEDED.filter((name) => !own[name]);
  if (missing.length) throw new Error(`.env.production-site: missing ${missing.join(', ')}`);
  if (!own.VITE_SUPABASE_KEY.startsWith('sb_publishable_')) throw new Error('VITE_SUPABASE_KEY is not a public key');
}

export function pagesBeside(mode, env) {
  const real = mode === SITE;
  const values = {
    address: env.VITE_ADDRESS || '(se pondrá antes de abrirla al público)',
    owner: env.VITE_OWNER || '(la página está en pruebas: el nombre se pondrá antes de abrirla al público)',
    contact: env.VITE_CONTACT ? `<a href="mailto:${env.VITE_CONTACT}">${env.VITE_CONTACT}</a>` : '(la página está en pruebas: la dirección se pondrá antes de abrirla al público)',
    place: env.VITE_DATA_PLACE || '(la página está en pruebas)',
  };
  let out;
  return {
    name: 'pages-beside',
    apply: 'build',
    configResolved(config) {
      if (real) checkSite();
      out = resolve(config.root, config.build.outDir);
    },
    generateBundle() {
      for (const fileName of readdirSync('pages')) {
        const source = readFileSync(`pages/${fileName}`, 'utf8').replace(/\{\{(\w+)\}\}/g, (_, name) => values[name] ?? this.error(`${fileName}: ${name}`));
        this.emitFile({ type: 'asset', fileName, source });
      }
      if (real) this.emitFile({ type: 'asset', fileName: '_headers', source: PAGE_HEADERS });
    },
    // On an address of its own: see check/index.html.
    closeBundle() {
      if (!real) return;
      mkdirSync(`${out}-check`, { recursive: true });
      writeFileSync(`${out}-check/index.html`, readFileSync('check/index.html'));
      writeFileSync(`${out}-check/_headers`, checkHeaders(env.VITE_PAGE_URL));
    },
  };
}
