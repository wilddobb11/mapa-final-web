import { defineConfig, loadEnv } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { pagesBeside } from './tools/pages.js'

// The page can only connect to the project of the accounts, and frame the check against robots; without them, to nothing.
const connectOnlyTo = (address, check) => ({
  name: 'connect-only-to',
  transformIndexHtml: (html) => {
    const allowed = [address && `; connect-src ${new URL(address).origin}`, check && `; frame-src ${new URL(check).origin}`].filter(Boolean)
    if (!allowed.length) return html
    const closed = "form-action 'none'"
    if (!html.includes(closed)) throw new Error('index.html: content policy not found')
    return html.replace(closed, closed + allowed.join(''))
  },
})

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd())
  return { plugins: [connectOnlyTo(env.VITE_SUPABASE_URL, env.VITE_CHECK_URL), viteSingleFile(), pagesBeside(mode, env)] }
})
