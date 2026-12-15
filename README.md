# cristianchica.com

Personal website of Cristian Camilo Chica Castaño. Static site built with [Astro](https://astro.build); page content is written as React components that render to HTML at build time.

## Running locally

```bash
npm install
npm run dev       # dev server at http://localhost:4321
npm run build     # static build -> dist/
npm run preview   # serve the production build
npm test          # unit tests (vitest), including the simulator checks
```

Deploys to Vercel automatically on every push to `main`; pull requests get a preview deployment.

## How it fits together

| Piece | Where | Notes |
|---|---|---|
| Pages | `src/pages/*.astro` | One file per route. Each wraps a React page component in the base layout. |
| Layout and `<head>` | `src/layouts/Base.astro` | Title, description, canonical, Open Graph, Twitter and JSON-LD from `src/seo.js`. |
| Route metadata | `src/seo.js` | Also drives `sitemap.xml` (`src/pages/sitemap.xml.js`). |
| Content | `src/data/` | Papers, trajectory, projects, posts. Edit these to change the copy. |
| Page components | `src/components/` | React, rendered to static HTML. No React ships to the browser unless a page uses `client:*`. |
| Browser script | `src/scripts/site.js` | The only JavaScript on most pages (~2 KB gzipped): email links, copy button, consent banner, analytics clicks, privacy opt-out. |
| Interactive islands | `src/pages/writing/openai-math-release.astro` | The post hydrates with `client:idle` for its interactive charts. |
| Pricing simulator | `src/sim/`, `src/components/simulator/` | Q-learning port in TypeScript (`qlearning.ts`), Calvano et al. market (`bertrand.ts`), seeded RNG (`rng.ts`), Web Worker (`worker.ts`). The page computes the default run at build time. Tests: `src/sim/sim.test.ts`. |
| Design system | `src/agt-design/` | Tokens and components; tokens are imported in `src/index.css`. |

## Analytics

GA4 loads only after consent in the cookie banner, and never with Do Not Track on (`src/utils/analytics.js`). Clicks are tracked declaratively: add `data-track` to a link and `src/scripts/site.js` sends the event.

| Event | Markup | Key event |
|---|---|---|
| `contact_email` | `<EmailLink source="...">`, `<CopyEmailButton source="...">` | yes |
| `cv_download` | `data-track="cv_download" data-location="..."` | yes |
| `paper_click` | `<PaperRow location="...">` or `data-track="paper_click" data-paper-title="..." data-location="..."` | yes |
| `outbound_click` | `data-track="outbound_click" data-destination="..." data-location="..."` | no |

## Adding a page

1. Add the route's title and description to `ROUTES` in `src/seo.js`.
2. Create `src/pages/<route>.astro` that renders your component inside `<Base route="/<route>">`.
