# Search and AI agents

The site is meant to come up when someone, or an assistant answering for them, looks for weekend volunteering in Bengaluru or Bangalore.

## Volunteer guide

`/volunteer/` (`src/pages/volunteer.astro`) is the page for "weekend volunteering in Bengaluru/Bangalore". Its title leads with that phrase. The home page's title is about the NGO (`copy.yaml` → `meta`), so the two don't compete for the same search.

- It has the live sessions, what you'd do, where we meet (with the community centre), internships and a visible FAQ. The FAQ also goes out as `FAQPage` structured data.
- The old site's volunteering, FAQ and internship URLs redirect to it.
- Keep both city names in titles and descriptions: people search for both.

## Structured data

The home page carries schema.org JSON-LD (`src/lib/structured-data.ts`):

- the `NGO`: registered office, the community centre with its map pin, contacts, registrations, socials, Bengaluru/Bangalore as the area served;
- a `DonateAction` pointing at the Razorpay page;
- the `WebSite`;
- one free `Event` per upcoming session from the events feed, linking to its sign-up page.

It is built from `site.yaml`, `copy.yaml` and the feed, so there is nothing to edit by hand. The rebuild on every events change keeps the sessions current. Check it with Google's [Rich Results Test](https://search.google.com/test/rich-results) after a deploy.

## Programme pages

`/education/`, `/nutrition/` and `/community/` (`src/content/programme-pages/`) are one page per home band. They serve searches about that kind of volunteering ("Spoken English volunteering in Bangalore", "nutrition drive volunteer Bengaluru").

- **Content.** Each has what happens at a session, its own upcoming sessions, its figures from the annual reports with the year and the PDF, photos and a visible FAQ.
- **Structured data.** The page with a breadcrumb home, its `FAQPage` and its sessions' `Event`s.
- **Links.** Each home band links its page ("More about …"), and `/llms.txt` lists them under Programmes. The header and footer don't, to keep their nav short.

## The page for companies

`/csr/` (`src/pages/csr.astro`) is for "CSR NGO in Bengaluru/Bangalore" and "employee/corporate volunteering in Bengaluru".

- **Title and hero.** Its title leads with "CSR and employee volunteering in Bengaluru (Bangalore)". The CSR-1 number sits in the hero, because it is the first thing a CSR team checks.
- **Structured data.** The page, its `FAQPage`, the volunteering days as a `Service` with an `Offer` per format, and the Kalakriti sponsorships as priced `Offer`s. The home page's `NGO` carries the CSR-1 number as an `identifier`.
- **Links.** The home page links to it under the partner logos and from the "Sponsor Kalakriti" ticket. The volunteer guide's FAQ, the footer and the phone menu link to it too.

## `/llms.txt`

`src/pages/llms.txt.ts` ([llmstxt.org](https://llmstxt.org)) serves the site in plain Markdown for AI agents, built from the same content and feed. It covers:

- what Proud Indian is;
- how to volunteer;
- the upcoming sessions with their sign-up links;
- programmes and donations;
- what companies can do (linking `/csr/`);
- reports and contacts.

## Markdown for agents

The site does content negotiation, as [Cloudflare's Markdown for Agents](https://developers.cloudflare.com/fundamentals/reference/markdown-for-agents/) does, without its Pro plan.

- **Which pages.** `/`, `/volunteer/`, `/csr/`, `/kalakriti/`, the programme pages, `/privacy/`, `/terms/` and `/assistants/`.
- **Which requests.** A request whose `Accept` header asks for `text/markdown`, and likes it at least as much as `text/html`, gets the page as Markdown. The response has `Content-Type: text/markdown`, `Vary: Accept` and an `x-markdown-tokens` estimate.
- **Everyone else.** Browsers, search crawlers and a bare `*/*` get the HTML as before.
- **How it's built.** The Markdown is built beside each page (`dist/volunteer/index.md`) from the same content and feed, by the `index.md.ts` endpoints in `src/pages/` and `src/lib/page-markdown.ts`. The home page's is the same text as `/llms.txt`.
- **How it's served.** Each page links it with `<link rel="alternate" type="text/markdown">` (`Base`'s `markdown` prop), and `functions/_middleware.ts` picks it per request. Fetched directly, the `.md` files are `noindex`.
- **New pages.** A new page gets Markdown with its own `index.md.ts`, the `markdown` prop, and a `noindex` line and a `Link` block in `_headers`.

Try it with `curl -H "Accept: text/markdown" https://proudindian.ngo/volunteer/`; `bun run qa:markdown` checks it.

## API catalog

`public/.well-known/api-catalog` ([RFC 9727](https://www.rfc-editor.org/rfc/rfc9727)) lists pi-dash's public events feed (`https://dash.proudindian.ngo/api/public/events`) for agents. It includes the feed's OpenAPI description (`/api/public/openapi.json`, `service-desc`) and health check (`/api/health`, `status`). The spec lives in pi-dash next to the feed; edit this file only if the feed moves or another public API is added.

## WebMCP

In a browser with `document.modelContext`, the pages register tools for its AI agent (`src/scripts/webmcp.ts`, [WebMCP](https://webmachinelearning.github.io/webmcp/)):

- `list-volunteer-sessions` (read-only) returns the sessions on the page, as last refreshed;
- `start-volunteer-sign-up` opens a session's sign-up link;
- `fill-donation-amount` (home only) sets the donate card's amount and scrolls to it.

The person still signs up on the dashboard and presses Donate and pays on Razorpay themselves; no tool books or pays. Without the API nothing runs. `qa:behaviour` checks the tools with a stand-in `modelContext`.

## Redirects from the old site

`public/_redirects` sends every page and report PDF of the old PHP site to where it lives now (301), so links and search ranking carry over. Keep them.

- Old pages go to their section of the home page.
- Old PDFs go to the identical file in `public/reports/` (matched by SHA-256).

## Crawlers

`public/robots.txt` allows everyone except `/styleguide/` and `/brand/`. It declares [content signals](https://contentsignals.org/): `search=yes, ai-input=yes, ai-train=yes`, so search engines and AI assistants may index, quote and learn from the site.

- `ai-input` is what lets assistants use it in answers.
- To opt out of model training only, set `ai-train=no` there.

Cloudflare can still block AI crawlers before robots.txt is read (Security → Bots → "Block AI bots" / AI Crawl Control). Since 9 October 2026 every search and AI crawler is allowed. Keep Cloudflare's managed robots.txt off, or it adds its own `Content-Signal` and `Disallow` lines on top of these.
