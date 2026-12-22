# Deploying to Cloudflare Pages

GitHub Actions checks, builds and deploys (`.github/workflows/ci.yml`, all in the `checks` job) with `wrangler pages deploy` (Wrangler is a devDependency). The target is the Cloudflare Pages project `proudindian` (<https://proudindian.pages.dev>) in the **Proud Indian** Cloudflare account. Cloudflare's own Git integration is not used.

| Trigger | Result |
|---|---|
| Push to `main` | Production deployment |
| Pull request | Preview deployment at `https://<branch>.proudindian.pages.dev` as soon as the site builds (the browser checks run after it), posted as a comment on the PR (one comment, updated on every push) and in the run summary. Pull requests from forks build and check but don't deploy. |
| `repository_dispatch` of type `events-changed` | Rebuild with fresh sessions (for pi-dash to call when an event changes) |
| `repository_dispatch` of type `gift-a-smile-changed` | The same rebuild, for pi-dash to call when the Gift a Smile feed changes |
| Nightly at 06:00 IST | Rebuild, only once `PUBLIC_EVENTS_URL` is set |
| Run workflow (Actions tab) | Manual rebuild |

Every run installs with the frozen lockfile. Production deploys only once every check in `checks` has passed (see [Conventions](../README.md#conventions)), and uploads the exact `dist/` those checks tested; a pull request's preview goes up right after the build. The image cache (`node_modules/.astro`) is kept between runs, so a build takes about 2 seconds instead of 11.

## Secrets and variables

They are set in repository settings → Secrets and variables → Actions.

- Secret `CLOUDFLARE_API_TOKEN`: an account-owned API token in the Proud Indian account ("GitHub Actions: proud-indian-ngo/website (Pages deploy)"), with Pages Write only. Replace it there if it leaks.
- Secret `CLOUDFLARE_ACCOUNT_ID`: the Proud Indian account ID.
- Variable `PUBLIC_EVENTS_URL`: the pi-dash events feed, `https://dash.proudindian.ngo/api/public/events?city=BLR` (see [Events](events.md)). The build in CI reads it; Cloudflare Pages doesn't build, so it isn't set there.
- Variable `PUBLIC_TURNSTILE_SITE_KEY`: the site key of pi-dash's own Turnstile widget ("proudindian.ngo +2" in the Proud Indian account), because pi-dash verifies the checkout's token with that widget's secret key. Its hostnames include `proudindian.ngo`; preview deployments on `pages.dev` are not listed, so Pay fails the bot check there.
- Variable `PUBLIC_GIFT_A_SMILE_API`: pi-dash's Gift a Smile API, `https://dash.proudindian.ngo/api/gift-a-smile` (see [Gift a Smile](gift-a-smile.md)).
- Variable `PUBLIC_POSTHOG_KEY`: the website's PostHog project API key (see [Analytics](analytics.md)).

## Going live

After the first deployment, go live in the Cloudflare dashboard: add `proudindian.ngo` (and `www`) as custom domains of the Pages project, and redirect `www` to the bare domain.

## Static output and the Pages Function

The output is fully static, with no adapter. The one Pages Function, `functions/_middleware.ts`, serves the pages' Markdown to AI agents (see [Search and AI agents](search-and-agents.md)).

`public/_routes.json` keeps the assets away from the Function: `/_astro/*`, images, PDFs, icons, `llms.txt`, the sitemap, `/.well-known/*`. That way only page requests count towards the Free plan's 100,000 Functions requests a day. Add a new top-level asset there too.

## Headers

`public/_headers` sets the following:

- **Caching:**
  - the hashed `/_astro/*` assets get a year, immutable;
  - HTML revalidates on every visit;
  - icons and the OG image get a day;
  - the report PDFs in `/reports/*` get a year (served inline as `application/pdf`), so a corrected report needs a new file name.
- **Security headers:** HSTS, nosniff, frame denial, a referrer policy, a permissions policy and a CSP.
  - The CSP `connect-src` allows `https://dash.proudindian.ngo`. If `PUBLIC_EVENTS_URL` or `PUBLIC_GIFT_A_SMILE_API` points anywhere else, add that origin.
  - Cloudflare Web Analytics is enabled for proudindian.ngo in the Cloudflare dashboard, so the CSP also allows its beacon: `https://static.cloudflareinsights.com` in `script-src` and `https://cloudflareinsights.com` in `connect-src`. If the analytics is turned off, remove both and update the privacy policy (`src/content/privacy.md`) to match.
  - PostHog only needs `https://us.i.posthog.com` in `connect-src` (see [Analytics](analytics.md)).
  - `public/robots.txt` and the generated `sitemap-index.xml` exclude `/styleguide/` and `/brand/`; everything under `/brand/` also gets `X-Robots-Tag: noindex, nofollow`.
- **Link headers** ([RFC 8288](https://www.rfc-editor.org/rfc/rfc8288)) for agent discovery:
  - `/`, `/volunteer/`, `/csr/`, `/kalakriti/`, `/education/`, `/nutrition/`, `/community/`, `/privacy/`, `/terms/` and `/assistants/` point to their Markdown (`rel="alternate"; type="text/markdown"`) and to `/llms.txt` (`rel="describedby"`);
  - `/` also points to the API catalog (`rel="api-catalog"`);
  - a new page with Markdown gets its own `Link` block.
- **API catalog:** `/.well-known/api-catalog` is served as `application/linkset+json`, cached for an hour.
