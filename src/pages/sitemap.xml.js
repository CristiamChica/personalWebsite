// sitemap.xml generated from the same route list as the <head> metadata
import { ROUTES, SITE_URL } from '../seo.js'

export function GET() {
  const today = new Date().toISOString().slice(0, 10)
  const urls = Object.keys(ROUTES)
    .map(p => `  <url><loc>${SITE_URL}${p}</loc><lastmod>${today}</lastmod></url>`)
    .join('\n')
  const body = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`
  return new Response(body, { headers: { 'Content-Type': 'application/xml' } })
}
