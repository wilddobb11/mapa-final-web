// The project of the accounts: its address and its public key, from `.env` when the page is built. Null without
// a project: then the entrance shows them disabled.

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_KEY;

export const CLOUD = url && key ? { url, key } : null;

// Who is responsible for the data, said before creating an account.
export const OWNER = import.meta.env.VITE_OWNER;

// Any build with accounts but the real page (tools/pages.js).
export const IS_TEST = Boolean(CLOUD) && import.meta.env.MODE !== 'production-site';

// The check against robots (check/): its address and its public key, or null without one.
const check = { url: import.meta.env.VITE_CHECK_URL, key: import.meta.env.VITE_CHECK_KEY };
export const CHECK = check.url && check.key ? check : null;

// Inside the Windows program, where there is neither a tab nor a page to reload. `chrome.webview` exists nowhere else.
export const IN_PROGRAM = Boolean(globalThis.chrome?.webview);

// Where the links of the emails lead: this page, or the published one from the program or a file of the computer.
export const RETURN_TO =
  !IN_PROGRAM && globalThis.location?.protocol.startsWith('http') ? location.origin + location.pathname : import.meta.env.VITE_PAGE_URL;
