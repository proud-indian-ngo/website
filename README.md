# proudindian.ngo

The Proud Indian website: a fully prerendered [Astro](https://astro.build) site, styled with Tailwind CSS v4 on a token system, deployed to Cloudflare Pages.

One page for the Proud Indian NGO in Bengaluru covers the programmes (Teach, Feed, Paint, Connect), the Kalakriti festival, upcoming volunteer sessions, donations, reports and trustees. The site also has:

- a volunteer guide (`/volunteer/`);
- a page per programme band (`/education/`, `/nutrition/`, `/community/`);
- the Gift a Smile campaign and its wishlist (`/gift-a-smile/`);
- a privacy policy and terms of use;
- a help page for Proud Indian in ChatGPT and Claude (`/assistants/`);
- an internal style guide and an internal brand kit (`/brand/`).

Related repos and services:

- Repo: <https://github.com/proud-indian-ngo/website>. Pushes to `main` deploy to Cloudflare Pages (see [Deploying](docs/deploying.md)).
- Brand tokens, primitive CSS, fonts and logo artwork come from [proud-indian-ngo/design](https://github.com/proud-indian-ngo/design) (`@proudindian/design`; see [Design package](docs/styling.md#design-package-proudindiandesign)).
- Volunteer sign-up and events live in **pi-dash** ([proud-indian-ngo/dash](https://github.com/proud-indian-ngo/dash), `dash.proudindian.ngo`). Donations go to a **Razorpay** payment page.

## Documentation

This file covers running the site, its environment variables, its layout and the checks. Each other area has its own file in `docs/`:

| Doc | Covers |
|---|---|
| [Editing content](docs/content.md) | Which file to edit for each part of the site |
| [Events](docs/events.md) | The Volunteer section: the pi-dash feed, how sessions reach the page, testing, rebuilds |
| [Gift a Smile](docs/gift-a-smile.md) | The campaign page: privacy, the API, the views, the wishlist, the checkout, fundraisers |
| [Donations](docs/donations.md) | The Razorpay links, the amount parameter, what happens after paying |
| [Deploying](docs/deploying.md) | Cloudflare Pages: secrets and variables, going live, the Pages Function, headers |
| [Analytics](docs/analytics.md) | Cloudflare Web Analytics and PostHog |
| [Search and AI agents](docs/search-and-agents.md) | Structured data, `/llms.txt`, Markdown for agents, WebMCP, redirects, crawlers |
| [Styling](docs/styling.md) | Tailwind and the tokens, the brand kit, the `@proudindian/design` package |
| [Motion](docs/motion.md) | Motion, sound, scrollbars, margin doodles |
| [Performance](docs/performance.md) | `bun run qa:perf` and what it reports |

## Run

Two runtimes are needed:

- [Bun](https://bun.sh) 1.4.2+ (`packageManager` in `package.json`) runs Astro (`bunx --bun astro`) and every script.
- Node 22.12+ runs the tools whose launchers ask for Node (Wrangler, the Playwright CLI, commitlint).

```sh
bun install
bun run dev        # http://localhost:4321
bun run build      # static site in dist/
bun run preview    # serve dist/ at http://localhost:4321
```

| Command | What it does |
|---|---|
| `bun run check` | Formatting (oxfmt), lint (oxlint), the design package check and the style lint (raw hex, retired token names) |
| `bun run check:types` | `astro check` (TypeScript 6; `astro check` does not support TypeScript 7 yet) |
| `bun run fix` | Format and auto-fix lint |
| `bun run check:fallow` | [fallow](https://fallow.tools): unused files, exports and dependencies, and duplicated code (both must be clean) |
| `bun run report:health` | fallow's complexity and maintainability report, with refactoring targets (advisory, not a gate) |
| `bun run check:updates` | List outdated dependencies interactively ([taze](https://github.com/antfu-collective/taze)); Renovate opens the PRs anyway |
| `bun run check:design` | The installed `@proudindian/design` matches the version the site expects; a `file:` install is not stale; the `public/` brand files are byte-identical to the package's |
| `bun run check:razorpay` | The live Razorpay page still pre-fills the amount from `site.yaml` → `links.razorpay` (item name and minimum; see [Donations](docs/donations.md)) |
| `bun run design:sync` | Copy the favicons and `og.png` from the package into `public/` (after a package update) |
| `bun run qa:behaviour` | Motion-on behaviour checks against a running site (reveals, loops, Pause, menu, drawer, donate, scroll lock); see [Quality checks](#quality-checks) |
| `bun run qa:doodles` | The margin doodles touch no content, rail, header pill or viewport edge, at 390 to 2560px, on the home page, the volunteer guide, `/csr/`, `/kalakriti/` and the programme pages (serves `dist/` itself; run `bun run build` first, or set `SITE`; `PAGES` picks pages). See [Margin doodles](docs/motion.md#margin-doodles) |
| `bun run qa:markdown` | Markdown for agents: serves `dist/` with the Pages Function (`wrangler pages dev`) and checks that `Accept: text/markdown` gets each page's Markdown while browsers get the HTML, `_headers` (Link included) and `_redirects` as before, and that `/.well-known/api-catalog` is a linkset (run `bun run build` first, or set `SITE` to a deployment). See [Search and AI agents](docs/search-and-agents.md) |
| `bun run qa:events` | The events flow end to end against the mock feed (`bun run qa:events:mock`); see [Events](docs/events.md) |
| `bun run qa:gift-a-smile` | `/gift-a-smile/` in every state against the mock API (`bun run qa:gift-a-smile:mock`): it builds the site once per state and checks the page in a browser; see [Gift a Smile](docs/gift-a-smile.md) |
| `bun run qa:lighthouse` | Lighthouse ×3 on mobile and desktop, for the home page, the volunteer guide, `/csr/`, `/kalakriti/`, the programme pages, `/gift-a-smile/`, `/privacy/`, `/terms/` and `/assistants/` (`PAGES` picks pages), against `dist/` served like Cloudflare Pages; fails if accessibility, best practices or SEO drop below 100, or performance below 90, CLS above 0.1 or TBT above 200ms. CI runs it on pull requests and pushes (the `lighthouse` job, not required), mobile and desktop on separate runners; `FORMS=desktop` runs one |
| `bun run qa:perf` | Build, serve like Cloudflare Pages (brotli, `_headers`), Lighthouse ×5 on mobile and desktop, and the frame profiler at 4× and 6× CPU throttling (see [Performance](docs/performance.md)) |
| `bun run motion:load` | Regenerate `src/styles/sections/load-motion.css` (the header and hero load sequence) from `scripts/load-motion.ts`; `bun run check` fails if it is out of date |
| `bun run decks` | Render the two pitch decks, CSR and Kalakriti sponsorship, to `src/assets/decks/<deck>.pdf` with a cover preview each; `bun run decks kalakriti` renders one. Their own copy is `src/content/decks.yaml`; prices, formats, costs, editions, registrations, partners and the safeguarding rules come from the pages' content files, so re-run after changing any of those and commit the PDFs. `/brand/` lists them under Pitch decks |
| `bun run og` | Render the per-page share images (`src/content/og.yaml`) to `public/og/<page>.png`, in the brand card's style; `bun run og volunteer` renders one. Commit the PNGs. The home page keeps the package's `public/og.png` |

Lint and format match proud-indian-ngo/dash:

- oxlint, with correctness rules as errors;
- oxfmt, with ultracite settings, inlined.

The oxfmt formatter can sort Tailwind classes, but it does not format `.astro` files. Classes in markup are therefore not auto-sorted.

### Conventions

These follow proud-indian-ngo/dash.

- **Hooks.** Lefthook (`bun install` sets it up) formats and lints staged files, runs the design and style checks and the type check on commit, and checks the commit message.
- **Commits and PR titles** are [Conventional Commits](https://www.conventionalcommits.org) (`feat: …`, `fix(events): …`, `chore(deps): …`; lower-case subject, at most 100 characters), checked by commitlint (`commitlint.config.ts`). Pull requests are squash-merged with the PR title as the commit message, so the title is what lands on `main`.
- **CI.** `.github/workflows/ci.yml` runs two jobs on every pull request and push:
  - `checks`: lint, types, fallow, build, `qa:behaviour`, `qa:doodles`, `qa:gift-a-smile`, `qa:markdown`, and the Razorpay check as a warning, then the deploy. `checks` is required on `main`, which also needs a pull request with one approval (admins can push directly).
  - `lighthouse`, beside `checks`, with the scores in the run summary. It isn't required, because performance scores on shared runners vary, so the 100 target stays a manual check (`qa:perf`). Its build takes Gift a Smile from the mock API (`qa:gift-a-smile:mock`, an open wishlist). That way `/gift-a-smile/` is measured in its fullest state whatever the live Campaign is doing.
  - Some runs skip steps. A change that only touches Markdown outside `src/` skips the browser checks and Lighthouse (`.github/docs-only.sh`). The `events-changed` and nightly rebuilds skip lint, types and fallow, since the code is `main`'s and already checked.
- **Evidence.** A pull request that changes more than Markdown or `.github/` carries evidence from `boat-kit verify`: the QA checks it ran in a sandbox, and screenshots of a visible change before and after. `.github/workflows/evidence.yml` checks it; [.boat/README.md](.boat/README.md) says what to pass.
- **Links.** PDFs and other sites open in a new tab; our own pages and the volunteer dashboard stay in this one (`opensNewTab` in `src/lib/links.ts`).
  - A new-tab link takes `newTab()` for its target and rel and ends with `<NewTab />`: "↗" plus "(opens in a new tab)" for screen readers.
  - Buttons take the `newTab` prop. Links in content text (`inline()`) and the Markdown pages (privacy, terms, assistants) get it automatically.
  - An `aria-label` goes through `newTabLabel()`.
  - Partner logos are `rel="sponsored"`, since sponsors get their name on Kalakriti (Google's link spam policy).
- **Dependencies.** [Renovate](https://docs.renovatebot.com) (`renovate.json`) opens update PRs on weekday mornings (IST):
  - patches are grouped and automerged once `checks` passes;
  - minor updates are grouped into one PR;
  - `@proudindian/design` releases get their own PR.
- **Security.** Dependabot security updates and secret scanning (with push protection) are on.

## Environment

Copy `.env.example` to `.env` for local overrides.

| Variable | Default | Purpose |
|---|---|---|
| `PUBLIC_EVENTS_URL` | unset | The pi-dash public events API. When unset, the poster points to the dashboard and no sessions are shown (see [Events](docs/events.md)). |
| `PUBLIC_TURNSTILE_SITE_KEY` | unset | Cloudflare Turnstile's site key for the Gift a Smile checkout (public; its secret key is pi-dash's). When unset, the wishlist stops at the basket and says paying opens soon. |
| `PUBLIC_GIFT_A_SMILE_API` | unset | pi-dash's Gift a Smile API, up to and including its prefix (`https://dash.proudindian.ngo/api/gift-a-smile`). When unset, `/gift-a-smile/` is the "before opening" story without a date (see [Gift a Smile](docs/gift-a-smile.md)). |
| `PUBLIC_POSTHOG_KEY` | unset | PostHog project API key for product analytics (see [Analytics](docs/analytics.md)). When unset, or on any host but `proudindian.ngo`, nothing is sent. |
| `PUBLIC_SITE_URL` | `https://proudindian.ngo` | Canonical origin for canonical links, Open Graph and the sitemap |

## Structure

```
src/
  content.config.ts        typed content collections
  content/                 site.yaml, copy.yaml, kalakriti.yaml, reports.yaml, trustees.yaml, programmes/*.yaml
  assets/                  photos/, cutouts/, board/ (optimised at build)
  layouts/Base.astro       head (SEO, OG, Twitter, icons), motion decision, font preloads, scripts
  pages/                   index, volunteer (the volunteer guide), education, nutrition, community (programme pages),
                           gift-a-smile (the campaign and its wishlist), [doc] (/privacy/, /terms/ and /assistants/, from
                           src/content/*.md), thanks (after a donation), 404, styleguide,
                           llms.txt and index.md.ts endpoints (Markdown for AI agents)
  components/
    sections/              Header, PhoneMenu, ProgrammeIndex, Hero, Marquee, ProgrammesIntro, ProgrammeBand,
                           Kalakriti, Volunteer, Donate, Reports, Trustees, ReportsDrawer, Closing, Footer,
                           StickyDonateBar
    ui/                    primitives (Button, Chip, Sticker, Polaroid, Peg, Ticket, Card, SectionLabel, AccentWord,
                           Doodle, Img)
    doodles/               generic brand doodles (sun, book, bowl, heart, star, sparkle, clock, notepad, bird, ...),
                           inline SVG (see Design package)
    brand/                 logo sprite, lockup, seal (seal artwork from the package)
    scenes/                site-only SVG scenes (street scenes, bunting, clothesline, footer margins, plane path)
    programme/             the programme pages' template and sections (what happens, numbers, photos); it reuses the
                           guide hero, the sessions and the FAQ section
    volunteer/             the volunteer guide's own sections (hero, what you'd do, where, internships, FAQ); it reuses
                           Header, PhoneMenu, Volunteer, Closing, Footer and StickyDonateBar, whose "#…" links go to the
                           home page unless the page lists the anchor (`anchors`, src/lib/links.ts)
    gift-a-smile/          the campaign page: hero and film slot, the content sections, and WishJar (the wishlist: jar,
                           hand and granted wishes, with its own data and script)
    margins/               margin doodles: placements.ts (seeded scatter), MarginDoodles (one layer per section),
                           MarginSprite (the package's outline sprite, inlined once)
  lib/                     content helpers, image resolver, events (contract, load, render, format), structured data,
                           gift-a-smile (the API module, the build-time load, the drawings, how a Wish is worded)
  scripts/                 client modules: reveal, loops, wobble, plane, coins, donate, reports drawer, rail, menu,
                           nudge, pause, sound, events refresh, analytics (entry: main.ts); gift-a-smile/ (the wishlist's
                           own script, loaded only by its page)
  styles/                  global.css (entry: package CSS + site CSS), sections/, base.css (site-only), images.css
scripts/                   check-css.ts (style lint), check-design.ts (package check, design:sync),
                           qa/ (behaviour, doodles, events, markdown, mock-events, perf)
functions/                 _middleware.ts: the Cloudflare Pages Function that serves the Markdown to agents
public/                    _headers, _redirects (old site URLs), _routes.json (what runs the Pages Function), robots.txt, site.webmanifest, favicons and og.png (copies of package files),
                           reports/ (the report PDFs)
```

## Quality checks

`bun run check`, `bun run check:types`, `bun run qa:behaviour` and `bun run qa:doodles` are the bar for a change.

```sh
bun run build && bun run preview                # serves the site at http://localhost:4321 (or set SITE)
bun run qa:behaviour   # motion on: reveals, loops, Pause, reduced motion, wobble, hash links, rail, menu, drawer,
                       # donate deep links, coins, swipe, plane, the drawer and menu scroll lock; exits 1 on a failure
bun run qa:doodles     # margin doodles clear of content at 390-2560px (needs a build, or SITE=...)
bun run qa:markdown    # Accept: text/markdown gets Markdown, browsers get HTML (needs a build, or SITE=...)
```

## TODO

- [ ] **Privacy policy follow-ups.** Published on 2026-10-09 after an internal review (no lawyer); a legal review is still worth doing when it becomes possible. The `<!-- NOTE: ... -->` comments in `src/content/privacy.md` list what is still open:
  - a verifiable parental-consent process for photos and Kalakriti before the DPDP Rules on it apply (13 May 2027);
  - the R2 private-storage cutover;
  - the dashboard checking the 18+ rule at sign-up (a pi-dash pull request is in progress).
- [ ] **Custom domains.** Add `proudindian.ngo` and `www` to the Pages project once the Razorpay URLs are checked.
- [ ] **Real-device check.** The safe-area insets (notch, home indicator) for the sticky donate bar, the menu and the drawer are only verified in CSS; check them on an iPhone.
- [ ] **Razorpay redirects and webhooks.** Before moving DNS, check the Razorpay dashboard for a redirect URL or webhook pointing at the current PHP site (`payment_success.php`, `verify-razorpay-payment.php`, `webhooks-verify.php`). The new site has no server, so those stop working.
