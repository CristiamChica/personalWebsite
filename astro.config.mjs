// @ts-check
import { defineConfig } from 'astro/config'
import react from '@astrojs/react'

// Static site: every page is built to HTML. React components render at build time and
// only ship JavaScript where a page asks for it with a client:* directive.
export default defineConfig({
  site: 'https://www.cristianchica.com',
  integrations: [react()],
  // /research -> research.html, served at /research by `cleanUrls` in vercel.json
  build: { format: 'file' },
  trailingSlash: 'never'
})
