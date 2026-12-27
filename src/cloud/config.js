// The project of the accounts: its address and its public key, from `.env` when the page is built. Null without
// a project, and in the Windows program, whose accounts come later: then the entrance shows them disabled.

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_KEY;

export const CLOUD = url && key && !globalThis.chrome?.webview ? { url, key } : null;

// Where the links of the emails lead: this page, or the published one from a file of the computer.
export const RETURN_TO = globalThis.location?.protocol.startsWith('http')
  ? location.origin + location.pathname
  : import.meta.env.VITE_PAGE_URL;
