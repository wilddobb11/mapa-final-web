import { defineConfig, loadEnv } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

// The page can only connect to the project of the accounts; without one, to nothing.
const connectOnlyTo = (address) => ({
  name: 'connect-only-to',
  transformIndexHtml: (html) => {
    if (!address) return html
    const closed = "form-action 'none'"
    if (!html.includes(closed)) throw new Error('index.html: content policy not found')
    return html.replace(closed, `${closed}; connect-src ${new URL(address).origin}`)
  },
})

export default defineConfig(({ mode }) => ({
  plugins: [connectOnlyTo(loadEnv(mode, process.cwd()).VITE_SUPABASE_URL), viteSingleFile()],
}))
