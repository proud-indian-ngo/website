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

- Repo: <https://github.com/proud-indian-ngo/website>. Pushes to `main` deploy to Cloudflare Pages (see [Deploying](#deploying-to-cloudflare-pages)).
- Brand tokens, primitive CSS, fonts and logo artwork come from [proud-indian-ngo/design](https://github.com/proud-indian-ngo/design) (`@proudindian/design`; see [Design package](#design-package-proudindiandesign)).
- Volunteer sign-up and events live in **pi-dash** ([proud-indian-ngo/dash](https://github.com/proud-indian-ngo/dash), `dash.proudindian.ngo`). Donations go to a **Razorpay** payment page.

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
| `bun run check:razorpay` | The live Razorpay page still pre-fills the amount from `site.yaml` → `links.razorpay` (item name and minimum; see [Donations](#donations)) |
| `bun run design:sync` | Copy the favicons and `og.png` from the package into `public/` (after a package update) |
| `bun run qa:behaviour` | Motion-on behaviour checks against a running site (reveals, loops, Pause, menu, drawer, donate, scroll lock); see [Quality checks](#quality-checks) |
| `bun run qa:doodles` | The margin doodles touch no content, rail, header pill or viewport edge, at 390 to 2560px, on the home page, the volunteer guide, `/csr/`, `/kalakriti/` and the programme pages (serves `dist/` itself; run `bun run build` first, or set `SITE`; `PAGES` picks pages). See [Margin doodles](#margin-doodles) |
| `bun run qa:markdown` | Markdown for agents: serves `dist/` with the Pages Function (`wrangler pages dev`) and checks that `Accept: text/markdown` gets each page's Markdown while browsers get the HTML, `_headers` (Link included) and `_redirects` as before, and that `/.well-known/api-catalog` is a linkset (run `bun run build` first, or set `SITE` to a deployment). See [Search and AI agents](#search-and-ai-agents) |
| `bun run qa:events` | The events flow end to end against the mock feed (`bun run qa:events:mock`); see [Events](#events-volunteer-section) |
| `bun run qa:gift-a-smile` | `/gift-a-smile/` in every state against the mock API (`bun run qa:gift-a-smile:mock`): it builds the site once per state and checks the page in a browser; see [Gift a Smile](#gift-a-smile) |
| `bun run qa:lighthouse` | Lighthouse ×3 on mobile and desktop, for the home page, the volunteer guide, `/csr/`, `/kalakriti/`, the programme pages, `/gift-a-smile/`, `/privacy/`, `/terms/` and `/assistants/` (`PAGES` picks pages), against `dist/` served like Cloudflare Pages; fails if accessibility, best practices or SEO drop below 100, or performance below 90, CLS above 0.1 or TBT above 200ms. CI runs it on pull requests and pushes (the `lighthouse` job, not required), mobile and desktop on separate runners; `FORMS=desktop` runs one |
| `bun run qa:perf` | Build, serve like Cloudflare Pages (brotli, `_headers`), Lighthouse ×5 on mobile and desktop, and the frame profiler at 4× and 6× CPU throttling (see [Performance](#performance)) |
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
| `PUBLIC_EVENTS_URL` | unset | The pi-dash public events API. When unset, the poster points to the dashboard and no sessions are shown (see [Events](#events-volunteer-section)). |
| `PUBLIC_TURNSTILE_SITE_KEY` | unset | Cloudflare Turnstile's site key for the Gift a Smile checkout (public; its secret key is pi-dash's). When unset, the wishlist stops at the basket and says paying opens soon. |
| `PUBLIC_GIFT_A_SMILE_API` | unset | pi-dash's Gift a Smile API, up to and including its prefix (`https://dash.proudindian.ngo/api/gift-a-smile`). When unset, `/gift-a-smile/` is the "before opening" story without a date (see [Gift a Smile](#gift-a-smile)). |
| `PUBLIC_POSTHOG_KEY` | unset | PostHog project API key for product analytics (see [Analytics](#analytics)). When unset, or on any host but `proudindian.ngo`, nothing is sent. |
| `PUBLIC_SITE_URL` | `https://proudindian.ngo` | Canonical origin for canonical links, Open Graph and the sitemap |

## Editing content

All content is YAML in `src/content/`, validated against typed schemas in `src/content.config.ts`, so a typo fails the build instead of shipping. Images are paths relative to `src/assets/` (e.g. `photos/teach-maths-class.jpg`). Put new images there; they are optimised at build time (AVIF with a JPG/PNG fallback, responsive widths, lazy-loaded).

| To change | Edit |
|---|---|
| Stats (3.6k+, 14k+, 23k+, 95%), registrations (80G, 12A, Darpan, PAN), founding date, emails, phone, addresses (registered office, community centre), social links, the register link, the Razorpay page | `src/content/site.yaml` |
| Any headline, paragraph, button label or section text | `src/content/copy.yaml`, in page order. `{placeholders}` such as `{darpan}` pull facts from `site.yaml`. |
| A programme band (Teach, Feed, Connect): line, chips, the three polaroids, the floor sticker, the link to its page | `src/content/programmes/teach.yaml`, `feed.yaml`, `connect.yaml` (`paint.yaml` only places Kalakriti in the order and the index rail). `page.slug` names the programme's page and is also the events feed's `programme` for its sessions |
| A programme's page (`/education/`, `/nutrition/`, `/community/`): its hero, what happens, the figures, the photos and the FAQ | `src/content/programme-pages/<slug>.yaml`, one template for the three (`src/components/programme/ProgrammePage.astro`). The sessions are the feed's events with that `programme`, in the build and the browser refresh. Every figure is from an annual report and sits under its year, which links the PDF (`reports.yaml`); a year without an annual report fails the build. A page without `photos` leaves the section out. |
| Kalakriti: edition, date, numbers, the 8 events and their photos, tickets | `src/content/kalakriti.yaml` |
| The festival's page (`/kalakriti/`): the day, every edition with its numbers and disclosure, Kalakriti Horizon, photos, how to get involved and the FAQ | `src/content/kalakriti-page.yaml`. The eight events' photos and the hero's cut-outs come from `kalakriti.yaml`, the sponsorship tiers from `csr.yaml`. Add each new edition to `editions.items` (newest first) with its disclosure, and update the hero's facts. Instagram posts link to `/kalakriti`, and the old `kalakriti.php` redirects here. |
| Annual reports, audited financials, project disclosures | `src/content/reports.yaml` (kind, title, year or date, url), with the PDFs in `public/reports/`. A scanned PDF gets a text layer before it goes in, so search engines and agents can read it: `ocrmypdf --skip-text --output-type pdf --optimize 0 in.pdf out.pdf` (the page images stay untouched). The registration certificates (CSR-1, 80G, 12A, NGO Darpan) are in `public/certificates/`, with their paths in `site.yaml` → `certificates`; the home page's registration pills and `csr.yaml` → `paperwork.items` link them by `cert` key (when one is renewed, replace the file, black out trustees' personal details first, and update the note in `csr.yaml`). Every count and year range on the page is derived from it. The drawer lists the first `copy.yaml` → `reports.disclosures.preview` disclosures, and its "See all" row reveals the rest in place. |
| Trustees | `src/content/trustees.yaml` (`fit` positions the cut-out in its tile) |
| Partners and supporters (the logo grid after the trustees on the home page, and before the closing on the volunteer guide) | `src/content/partners.yaml` (name, logo, url, in display order), with the logos in `src/assets/partners/` as transparent PNGs trimmed to the artwork, about 200px tall. The heading and lede are `copy.yaml` → `partners`. |
| Donation presets and the default amount | `copy.yaml` → `donate.card.presets` |
| Gift a Smile (`/gift-a-smile/`): every headline and line, the jar's words, the film's slot, last year's photos, and the note and drawing for each kind of gift | `src/content/gift-a-smile.yaml`. The Campaign, its dates and the Wishes come from pi-dash, never from this file (see [Gift a Smile](#gift-a-smile)) |
| The poster when sessions cannot be loaded | `copy.yaml` → `volunteer.unavailable` |
| The volunteer guide (`/volunteer/`): its hero, "What you'll do" cards, where we meet, internships and the FAQ | `src/content/volunteer.yaml`. The sessions, the how-to-join steps and the closing are shared with the home page (`copy.yaml`). FAQ answers can use `[text](url)` links and `{register}`, `{events}`, `{hr}`, `{connect}`, `{phone}`; emails become links. |
| The safeguarding rules, shown on `/volunteer/` and `/csr/` | `src/content/safeguarding.yaml`, one list for both pages and their Markdown. |
| The page for companies (`/csr/`): CSR and employee volunteering, the volunteering-day formats, Kalakriti sponsorship prices, the programmes with their Schedule VII activities, drives, how it works, the paperwork and the FAQ | `src/content/csr.yaml` (safeguarding from `safeguarding.yaml`). The registrations come from `site.yaml` (the CSR-1 number is `registrations.csr1`), the partner logos from `partners.yaml`, the latest reports from `reports.yaml`. Text can use `{csr1}`, `{darpan}`, `{taxExemption}`, `{registered}`, `{connect}`, `{finance}`, `{phone}` and the other site facts; the FAQ section is shared with `/kalakriti/` (`sections/FaqSection.astro`). |
| The privacy policy (`/privacy/`), the terms of use (`/terms/`) and the help page for AI assistants (`/assistants/`) | `src/content/privacy.md`, `terms.md` and `assistants.md`: Markdown with front matter (`title`, `description`, `summary` for `/llms.txt`, `draft`, `draftNote`, `effectiveDate`, `dateLabel`, `lede`). Every `.md` in `src/content/` is a page at `/<file name>/` (`src/pages/[doc].astro`) with its Markdown; a new one also needs an `og.yaml` card, a `Link` block and a `noindex` line in `_headers`, and the page lists in `scripts/qa/markdown.ts` and `lighthouse.ts` |
| The pitch decks on `/brand/` (CSR, and Kalakriti sponsorship): their headings, the "why", the plan and targets for the next Kalakriti, what each sponsorship gets, the timeline | `src/content/decks.yaml`, then `bun run decks` and commit `src/assets/decks/`. Everything else in them comes from the content files above. A slide that runs into the footer is reported |
| A page's share image (what WhatsApp, LinkedIn and X show for a link): its line, big word, chips, cut-outs and alt text | `src/content/og.yaml`, then `bun run og`; the page passes `og="<page>"` to `Base`. Pages without one use `public/og.png` |

The copy was finalised on 2026-10-08. Small edits followed on 2026-10-09: donate fine print and labels, the volunteer fallback, fewer repeated stats, and the page title, description and volunteer lede for search. Change it deliberately.

The YAML is plain files in git, so a git-backed CMS (Keystatic or Sveltia CMS) can be pointed at `src/content/` later without changing the site.

## Events (Volunteer section)

The "Next up" poster shows the next session and the "More weekends" tickets show the three after it.

- **One session.** The tickets row (heading, link and tickets) is hidden.
- **No sessions.** The poster switches to its empty state, with the same cut-out. It shows the "Next up" pill, the alarm clock, "Nothing on the calendar yet.", a line and a "Register on the dashboard" button (`site.yaml` → `links.register`). Its copy is `copy.yaml` → `volunteer.empty`, and its `aria-label` is "No upcoming sessions". The tickets row is hidden.

### The feed

The feed is pi-dash's `GET https://dash.proudindian.ngo/api/public/events` (proud-indian-ngo/dash#150): public, upcoming, not cancelled, never Kalakriti, no personal data, sorted by start time then id.

- **Defaults.** With no query it returns every active city, the next 30 days, at most 20 events.
- **City.** Because of that default, the site asks for Bengaluru with `?city=BLR` (a city code). An unknown or closed city gets a 400 listing the active codes.
- **Other parameters.** `from`, `days` (≤ 90) and `limit` (≤ 50) narrow it further, and a bad parameter gets a 400.
- **City fields.** Each event's `city` is the code (`BLR`) and `cityName` the name (`Bangalore`).
- **Caching and limits.** Responses are cached for 5 minutes (`stale-while-revalidate` an hour), and it allows 60 requests a minute per IP.

### How sessions reach the page

1. **Build time.** `src/lib/events/load.ts` fetches `PUBLIC_EVENTS_URL` (8s timeout) and validates the response against `src/lib/events/contract.ts`: `{ generatedAt, events: [{ id, occurrenceDate, name, summary, startTime, endTime, area, city, team, programme?, signUpUrl }] }`. The poster and tickets are rendered into the HTML.
   - `endTime` equals `startTime` for an open-ended session, which then shows its start time only.
   - `area` is "Neighbourhood, Bangalore", or just the city name when no area is set.
2. **Fallback.** The fallback applies when the variable is unset, or the request fails, times out or returns the wrong shape.
   - The build has no sessions and marks them unavailable.
   - In GitHub Actions the build adds an "Events feed" warning to the run with the reason. A Cloudflare challenge is named, from `cf-mitigated`.
   - `llms.txt`, the pages' Markdown and the `Event` structured data come from the build, so agents then see no sessions until a build succeeds.
   - The poster uses the empty-state layout with the `copy.yaml` → `volunteer.unavailable` copy: "Pick a weekend.", a line and a "See this week's sessions" button to `links.register`. Its `aria-label` is "Upcoming sessions are on the dashboard". The tickets row is hidden.
   - It never claims the calendar is empty, and the public never sees sample sessions or sign-up buttons for sessions that don't exist.
3. **Browser refresh.** On load, `src/scripts/events-refresh.ts` re-fetches the same URL with a ~4s timeout.
   - If the data differs from what was built, it re-renders the poster and tickets with the same renderer the build used (`src/lib/events/render.ts`).
   - In that case it also replaces the "unavailable" poster once live data arrives: with sessions, or with the empty state if the answer is empty.
   - An empty answer is followed: the page switches to the empty state. If the build was empty and the refresh finds sessions, the page switches to the normal poster and tickets.
   - Errors and timeouts keep whatever was built.
4. **Links.** Sign-up links are each event's `signUpUrl`, used exactly as sent: `https://dash.proudindian.ngo/register?interestEventId=<id>[&occDate=YYYY-MM-DD]`.
   - Never build them: `occDate` picks the occurrence of a recurring session, and pi-dash doesn't support other forms.
   - A new volunteer registers, verifies their email and lands on the event with their interest filed. An existing one signs in and taps "Show interest".
   - Only `https://dash.proudindian.ngo/` links are accepted.
   - Times are shown in IST.
5. **CORS.** The feed allows any origin (`Access-Control-Allow-Origin: *`).
   - On `localhost` and `127.0.0.1` the browser still skips the refresh of the production feed, so local runs and the QA don't change with the live sessions.
   - The page then keeps what the build fetched, which is enough for local work.
   - A local mock feed over http still refreshes.

### Testing locally

The events flow can run against a mock endpoint:

```sh
bun scripts/qa/mock-events.ts &                                     # http://127.0.0.1:8788/events
for m in a empty one; do                                            # three builds: many, none, one session
  curl -sX POST 127.0.0.1:8788/mode/$m
  PUBLIC_EVENTS_URL=http://127.0.0.1:8788/events bunx --bun astro build --outDir /tmp/dist-events-$m
done
python3 -m http.server 4330 -d /tmp/dist-events-a &
python3 -m http.server 4331 -d /tmp/dist-events-empty &
python3 -m http.server 4332 -d /tmp/dist-events-one &
bun scripts/qa/events.ts     # switches the mock between a, b, one, empty, slow, error, bad (SITE, SITE_EMPTY, SITE_ONE override the ports)
```

### Rebuilds

pi-dash checks the feed every 5 minutes. When it changed, pi-dash asks for a rebuild by sending the `events-changed` `repository_dispatch` to this repo (see [Deploying](#deploying-to-cloudflare-pages)). A nightly rebuild is the backstop. Visitors' browsers refresh the sessions on load either way.

## Gift a Smile

`/gift-a-smile/` is the yearly gift drive's page, at the same address every year: what Gift a Smile is, and, while a Campaign is open, the wishlist. All state lives in pi-dash ([proud-indian-ngo/dash](https://github.com/proud-indian-ngo/dash)); the site reads it and shows it. The decisions are on [issue 51](https://github.com/proud-indian-ngo/website/issues/51) and the build spec on [issue 65](https://github.com/proud-indian-ngo/website/issues/65).

### Privacy

The page shows a child's age, neighbourhood, item and price ("A 7-year-old from Bellandur, Bengaluru wishes for a badminton set") and nothing else. No Wish has its own address, and no donor's name is on the wishlist. This repo is public: never commit a child's name, a centre or real wishlist data, in code, fixtures or screenshots. The mock's list is made up.

### The API

The API is `PUBLIC_GIFT_A_SMILE_API` (`https://dash.proudindian.ngo/api/gift-a-smile`): JSON, CORS for this site, no cookies. Every request and the shape of every answer is in `src/lib/gift-a-smile/api.ts`, so a change to the contract is a change to that file.

1. **Build time.** `src/lib/gift-a-smile/load.ts` fetches `GET /feed` (8s timeout).
   - The answer is `{ campaign: null }`, or the Campaign (`slug`, `title`, `opensAt`, `closesAt`, `handoverDates`, `status`, `results`) with every Wish's `id`, `age`, `neighbourhood`, `item` and `price` (whole rupees, all-in).
   - The Wishes go into the page as compact JSON.
   - The page is built as "before opening" without a date when the variable is unset, the request fails, 404s or times out, or the answer has the wrong shape. In GitHub Actions the run then gets a warning. The build never fails.
2. **Browser.** `src/scripts/gift-a-smile/` asks `GET /status` (`{ status, counts, unavailable, funded }`) on load and every 30 seconds while the page is visible.
   - Granted Wishes leave the jar and join the list beneath it, and the counter moves.
   - A Wish someone else takes leaves the donor's hand with a note.
   - If the status says the Campaign has opened, closed or been handed over since the build, the page switches view.
3. **Rebuilds.** pi-dash sends the `gift-a-smile-changed` `repository_dispatch` when the feed changes, as it sends `events-changed` for sessions.

### The views

`data-when` in the markup names the views that show an element.

| Campaign | The page |
|---|---|
| none, unreachable at build, or `draft` | The story, last year's photos and, when the feed has one, the opening date. Nothing to sign up for |
| `open` | The wish jar: choose a kind of gift (or any) and how many (1, 3, 5 or 10; ten at most in one payment), pull them out, read the notes, put any or all back. Granted Wishes are listed beneath with the progress counter; a Wish someone is paying for is simply not in the jar for the moment |
| `open`, but the status endpoint fails | The jar as it was, picking paused, and a note with the general donation link. It resumes by itself |
| `closed` | "Every wish is covered", the wishlist hidden |
| `handed_over` with results | Wishes granted, split by donors, Fundraisers, companies and Proud Indian, the neighbourhoods and the photos (`img-src` in the CSP allows `https://dash.proudindian.ngo`; add the photos' origin if they are served from elsewhere) |

The page always answers 200 and always offers the general donation link.

### The wishlist

The wishlist is `src/components/gift-a-smile/WishJar.astro`. It carries its own data and script, so it can sit under another introduction later (a Fundraiser's page, a scroll story).

- **Picking reserves nothing**, since a Hold starts only at Pay.
- **Notes.** The notes in the jar are written from a template per kind of gift and describe the gift; they never speak as the child. In `gift-a-smile.yaml` → `items`, a word in the item's name picks its drawing and its line.
- **New kinds of gift.** A new kind of gift works without a change (the wrapped box and the fallback line). It can be given its own rule and drawing (`src/lib/gift-a-smile/art.ts`) later.
- **Motion.** All motion is decoration over a finished page and is skipped with Pause motion or reduced motion.

On phones (under the `tab` breakpoint, 701px), the jar, the checkout and the ending live in a full-screen sheet (`<dialog class="ga-sheet">`, `src/scripts/gift-a-smile/sheet.ts`). A launcher under How it works opens it; wider screens show the same markup in place.

- The sheet has three steps (pick, your card, your details) with a fixed bar at the bottom.
- It pushes a history entry per step, so the phone's Back steps back instead of leaving the page.
- While Razorpay Checkout is open the sheet leaves the top layer, since a modal dialog would sit above Checkout.

### The checkout

`Checkout.astro`, `src/scripts/gift-a-smile/checkout.ts`, `pay.ts` and `ending.ts` make up the same section's second step. It is only built when `PUBLIC_TURNSTILE_SITE_KEY` is set. The form's fields are named by their path in the request (`donor.email`, `receipt.pan`), so a 422 from pi-dash marks the field it names.

1. **Pay.** Pay validates the form and waits for the Turnstile widget if its script was slow. It then takes a token and sends `POST /baskets` with a `clientKey` (a UUID made for that press).
   - The body also carries `whatsappOptIn`. It holds the donor's answer to the unticked "Also message me on WhatsApp" box.
   - pi-dash holds the Wishes and answers with a Razorpay order (`orderId`, `keyId`, `amount` in paise, `checkoutTimeoutSeconds`). The Razorpay key id only ever comes from this answer.
   - If no usable answer comes, the page sends the request once more with the same key. pi-dash then returns the same Basket instead of holding again.
2. **Checkout.** Razorpay Standard Checkout opens once for that order, with the timeout pi-dash gave (8 minutes). The page sets no timer of its own.
   - Checkout closing is not proof that nothing was paid: a donor can approve in a UPI app and close it. So the page first asks `GET /baskets/:id` three times over a few seconds.
   - `paid`, `partly_refunded`, `refunded` or `pending` takes the path in step 3.
   - Otherwise it sends `POST /baskets/:id/release`; pi-dash keeps the Holds if Razorpay shows a payment attempt. The page tells the donor that no payment was seen and that money that did leave will be matched or refunded. It never says nothing was charged.
   - Pay then starts a new Basket and a new order; Checkout is never opened again for an order.
3. **After a payment.** The page sends `POST /baskets/:id/confirm` with Razorpay's payment id, order id and signature. When Checkout never reported the payment, it reads `GET /baskets/:id` instead. It asks again while the answer is `pending`.
   - `paid` shows the ending: each card sealed in an envelope and dropped in the delivery bag.
   - `partly_refunded` shows it for the funded Wishes and says which were refunded and how much.
   - `refunded` says the full amount is on its way back.
   - If no answer comes, the page says so and asks the donor not to pay again.
4. **Refusals.**
   - `409 wishes_unavailable` names the lost Wishes and shows the new total. When none are left, it sends the donor back to the jar instead.
   - `403 closed` switches to the closed view.
   - `429`, `503 payment_unavailable` and a request that failed before any order existed say nothing was charged.
   - A confirm that is refused or doesn't answer falls back to `GET /baskets/:id`, where `open` means "not heard yet" and is asked again.
5. **Leaving mid-payment.** Leaving releases nothing, and the browser asks before a reload or Back. The Basket's id (nothing else) is kept in `sessionStorage` (`ga-basket`). On load and with every status, the page asks `GET /baskets/:id`:
   - a paid Basket shows its ending;
   - an expired one is forgotten;
   - an open or pending one is asked about again.
6. **Status during a payment.** A status that says the wishlist closed does not switch the view while a payment is running or the ending is showing. Wishes of a Basket the page just released are not believed to be held by someone else for 30 seconds, since `/status` can be a few seconds old.

In an app's built-in browser (Instagram, Facebook and the like) a note beside Pay asks the donor to open the page in their own browser; Pay is not blocked.

The privacy notice the donor accepts is `gift-a-smile.yaml` → `checkout.notice`. Its `version` goes to pi-dash with the Basket, so change it whenever the text changes. Keep `src/content/privacy.md` ("Gift a Smile wishlist") in line too.

`public/_headers` gives `/gift-a-smile/*` its own CSP, Permissions-Policy and Cross-Origin-Opener-Policy for Turnstile and Razorpay Checkout.

### Fundraisers

Fundraisers are shared pages on top of the wishlist: each contributor pays for whole Wishes through the same checkout, and the payment is counted to the Fundraiser. The pages show first names and Wish counts, never an amount.

| Address | What it is |
|---|---|
| `/gift-a-smile/f/<slug>/` | A Fundraiser's page: title, story, progress as Wishes against the goal, who has given, a company's name and logo when it has one, and the wishlist beneath. Fundraisers are created after the build, so one static page (`src/pages/gift-a-smile/f/index.astro`) serves them all. `functions/gift-a-smile/f/[[path]].ts` answers every slug with it, asks pi-dash (1.5s at most, and the answer is kept in Cloudflare's cache for a minute, so a shared link asks once a minute rather than once a view) and writes the title and progress into the title and share tags, since link previews run no scripts; an unknown slug gets the page with a 404. The browser script reads the slug from the address and fetches `GET /fundraisers/:slug`. The wishlist only shows while the Fundraiser is `live`, and a Basket made there carries `fundraiser: { slug, showAs }`. `noindex`. With `astro dev`, which runs no Functions, use `/gift-a-smile/f/?s=<slug>` |
| `/gift-a-smile/fundraise/` | Starting one: name, email, phone, title, story, goal in Wishes, a Turnstile token, `POST /fundraisers`. pi-dash emails the organiser their link. The form is only there while the wishlist is open and `PUBLIC_TURNSTILE_SITE_KEY` is set |
| `/gift-a-smile/fundraise/manage/#t=<token>` | The organiser's page, opened from that email: state, the link to share, who has given, a form for the title and story (`PATCH`, approved again; a `409` because the page was closed elsewhere reloads it as closed), and closing the page. The token is in the fragment, so it never reaches a server log or a referrer; the page reads it once, takes it out of the address before anything else runs, keeps it in memory only (a reload needs the emailed link again) and loads no PostHog. Its headers are the site's own, without the Turnstile and Razorpay allowances. `noindex` |

pi-dash must email the organiser `https://proudindian.ngo/gift-a-smile/fundraise/manage/#t=<token>` and share `https://proudindian.ngo/gift-a-smile/f/<slug>/`.

### Across the site

Gift a Smile also shows up on other pages:

- The community page's Gift a Smile card and the home page's marquee link to `/gift-a-smile/`.
- While the wishlist is open, the Donate section carries a line with the closing date and a link (`copy.yaml` → `donate.giftASmile`), and `/llms.txt` says the same. "Open" is as of the build, which pi-dash triggers when that changes.
- The home page also gets a paper tag on the hero's Gift a Smile girl (`hero.giftASmile`).
- Before Volunteer, the home page also gets a band with the wish jar (`GiftASmileBand.astro`, `giftASmile`). It is filled at build time, pops its lid once it scrolls in and lets folded notes slip out on a loop.
- Every page's header and phone menu lead with a Gift a Smile link (`nav.giftASmile`, `menu.giftASmile`), except `/gift-a-smile/` itself.

`qa:gift-a-smile` checks that all of these show only while the wishlist is open.

The page has its share image (`og.yaml` → `gift-a-smile`, shared with the Fundraiser pages). It also has its Markdown for agents (`src/pages/gift-a-smile/index.md.ts`): the state, the number of wishes and their price range, how it works and the links. It never lists the wishes; no tool lists them or starts a payment either. The assistants' own tools (the "about" answer and the donation link in ChatGPT and Claude) are served by pi-dash, not by this repo.

### The film

`gift-a-smile.yaml` → `film` is the promotional film's slot. With `src` empty it is the poster photo with a "coming" note. To fill it, put an `.mp4` under `public/` and its path in `src`, and the slot plays it.

### Testing locally

The mock (`scripts/qa/mock-gift-a-smile.ts`) serves a made-up list of 640 Wishes and switches between every Campaign state and failure:

```sh
bun run qa:gift-a-smile:mock &                                             # http://127.0.0.1:8789/api/gift-a-smile
PUBLIC_GIFT_A_SMILE_API=http://127.0.0.1:8789/api/gift-a-smile bun run dev
curl -X POST 127.0.0.1:8789/mock/campaign/closed    # none | draft | open | closed | handed_over | error | missing | bad | slow
curl -X POST 127.0.0.1:8789/mock/fund/5             # someone else pays for five Wishes; /mock/hold/<id>, /mock/down/1
curl -X POST 127.0.0.1:8789/mock/baskets/lost       # the next Pay: ok | lost | lostall | closed | invalid | busy | down | error | dropped
curl -X POST 127.0.0.1:8789/mock/confirm/partly     # a paid Basket becomes: paid | pending | partly | refunded | error
curl -X POST 127.0.0.1:8789/mock/fundraisers/busy   # POST /fundraisers: ok | closed | invalid | busy | error; /mock/manage/<same>
# made-up Fundraisers: /gift-a-smile/f/?s=rao-family (live), acme-team (a company's), ended (closed), waiting (not approved)
# the organiser's page: /gift-a-smile/fundraise/manage/#t=mock-token-live-0001
curl -X POST 127.0.0.1:8789/mock/settle/paid        # the newest Basket, outside Checkout: paid | expired
curl -X POST 127.0.0.1:8789/mock/close              # the wishlist closes; Wishes and Baskets stay
curl -X POST 127.0.0.1:8789/mock/stale/1            # /status keeps listing released Wishes as held (0 ends it)
bun run qa:gift-a-smile                             # builds once per state and checks them all (MODES=open,draft picks; KEEP=1 reuses the builds)
```

## Donations

Buttons deep-link to Razorpay: `https://pages.razorpay.com/proud-indian-ngo-donate?your_donation=<rupees>`, with a minimum of ₹100.

- **Below the minimum.** The total dims, and the button reads "Enter ₹100 or more" and is `aria-disabled` (clicks do nothing). A note appears once an amount is typed.
- **Another amount.** Focusing or typing in the "Or enter another amount" field deselects the presets.
- **`/donate`** redirects (302) to the same page for people and assistants who guess the URL. It lives in `public/_redirects`, so change it with `links.razorpay.base`.

### The amount parameter

The parameter name is the Razorpay item name in snake case. It is configured once, in `site.yaml` → `links.razorpay`. **If the item is renamed in Razorpay, the amount silently stops pre-filling** (it happened once: the item became "Your donation").

`bun run check:razorpay` reads the live page and fails if the parameter or the minimum no longer match. CI runs it on every deploy and flags a mismatch as a warning without blocking the deploy.

### After paying

Razorpay sends donors to `/thanks/` (`src/pages/thanks.astro`, copy in `copy.yaml` → `thanks`). This thank-you page has:

- the matka;
- what the gift does;
- the receipts they will get;
- the payment ID, when Razorpay passes `razorpay_payment_id` back;
- links to volunteering and the reports.

It is noindex and out of the sitemap. Set it in Razorpay: Payment Pages → the donate page → Settings → "Redirect to a URL after successful payment" → `https://proudindian.ngo/thanks/`.

## Deploying to Cloudflare Pages

GitHub Actions checks, builds and deploys (`.github/workflows/ci.yml`, all in the `checks` job) with `wrangler pages deploy` (Wrangler is a devDependency). The target is the Cloudflare Pages project `proudindian` (<https://proudindian.pages.dev>) in the **Proud Indian** Cloudflare account. Cloudflare's own Git integration is not used.

| Trigger | Result |
|---|---|
| Push to `main` | Production deployment |
| Pull request | Preview deployment at `https://<branch>.proudindian.pages.dev` as soon as the site builds (the browser checks run after it), posted as a comment on the PR (one comment, updated on every push) and in the run summary. Pull requests from forks build and check but don't deploy. |
| `repository_dispatch` of type `events-changed` | Rebuild with fresh sessions (for pi-dash to call when an event changes) |
| `repository_dispatch` of type `gift-a-smile-changed` | The same rebuild, for pi-dash to call when the Gift a Smile feed changes |
| Nightly at 06:00 IST | Rebuild, only once `PUBLIC_EVENTS_URL` is set |
| Run workflow (Actions tab) | Manual rebuild |

Every run installs with the frozen lockfile. Production deploys only once every check in `checks` has passed (see [Conventions](#conventions)), and uploads the exact `dist/` those checks tested; a pull request's preview goes up right after the build. The image cache (`node_modules/.astro`) is kept between runs, so a build takes about 2 seconds instead of 11.

### Secrets and variables

They are set in repository settings → Secrets and variables → Actions.

- Secret `CLOUDFLARE_API_TOKEN`: an account-owned API token in the Proud Indian account ("GitHub Actions: proud-indian-ngo/website (Pages deploy)"), with Pages Write only. Replace it there if it leaks.
- Secret `CLOUDFLARE_ACCOUNT_ID`: the Proud Indian account ID.
- Variable `PUBLIC_EVENTS_URL`: the pi-dash events feed, `https://dash.proudindian.ngo/api/public/events?city=BLR` (see [Events](#events-volunteer-section)). The build in CI reads it; Cloudflare Pages doesn't build, so it isn't set there.
- Variable `PUBLIC_TURNSTILE_SITE_KEY`: the site key of pi-dash's own Turnstile widget ("proudindian.ngo +2" in the Proud Indian account), because pi-dash verifies the checkout's token with that widget's secret key. Its hostnames include `proudindian.ngo`; preview deployments on `pages.dev` are not listed, so Pay fails the bot check there.
- Variable `PUBLIC_GIFT_A_SMILE_API`: pi-dash's Gift a Smile API, `https://dash.proudindian.ngo/api/gift-a-smile` (see [Gift a Smile](#gift-a-smile)).
- Variable `PUBLIC_POSTHOG_KEY`: the website's PostHog project API key (see [Analytics](#analytics)).

### Going live

After the first deployment, go live in the Cloudflare dashboard: add `proudindian.ngo` (and `www`) as custom domains of the Pages project, and redirect `www` to the bare domain.

### Static output and the Pages Function

The output is fully static, with no adapter. The one Pages Function, `functions/_middleware.ts`, serves the pages' Markdown to AI agents (see [Search and AI agents](#search-and-ai-agents)).

`public/_routes.json` keeps the assets away from the Function: `/_astro/*`, images, PDFs, icons, `llms.txt`, the sitemap, `/.well-known/*`. That way only page requests count towards the Free plan's 100,000 Functions requests a day. Add a new top-level asset there too.

### Headers

`public/_headers` sets the following:

- **Caching:**
  - the hashed `/_astro/*` assets get a year, immutable;
  - HTML revalidates on every visit;
  - icons and the OG image get a day;
  - the report PDFs in `/reports/*` get a year (served inline as `application/pdf`), so a corrected report needs a new file name.
- **Security headers:** HSTS, nosniff, frame denial, a referrer policy, a permissions policy and a CSP.
  - The CSP `connect-src` allows `https://dash.proudindian.ngo`. If `PUBLIC_EVENTS_URL` or `PUBLIC_GIFT_A_SMILE_API` points anywhere else, add that origin.
  - Cloudflare Web Analytics is enabled for proudindian.ngo in the Cloudflare dashboard, so the CSP also allows its beacon: `https://static.cloudflareinsights.com` in `script-src` and `https://cloudflareinsights.com` in `connect-src`. If the analytics is turned off, remove both and update the privacy policy (`src/content/privacy.md`) to match.
  - PostHog only needs `https://us.i.posthog.com` in `connect-src` (see [Analytics](#analytics)).
  - `public/robots.txt` and the generated `sitemap-index.xml` exclude `/styleguide/` and `/brand/`; everything under `/brand/` also gets `X-Robots-Tag: noindex, nofollow`.
- **Link headers** ([RFC 8288](https://www.rfc-editor.org/rfc/rfc8288)) for agent discovery:
  - `/`, `/volunteer/`, `/csr/`, `/kalakriti/`, `/education/`, `/nutrition/`, `/community/`, `/privacy/`, `/terms/` and `/assistants/` point to their Markdown (`rel="alternate"; type="text/markdown"`) and to `/llms.txt` (`rel="describedby"`);
  - `/` also points to the API catalog (`rel="api-catalog"`);
  - a new page with Markdown gets its own `Link` block.
- **API catalog:** `/.well-known/api-catalog` is served as `application/linkset+json`, cached for an hour.

## Analytics

Two kinds, both cookieless:

- **Cloudflare Web Analytics** counts visits: page views, referrers, countries, devices and Core Web Vitals. It is enabled in the Cloudflare dashboard, which injects its beacon.
- **PostHog** (`src/scripts/analytics.ts`) shows what people do: time on page and scroll depth (from `$pageleave`), page-to-page paths, sessions, clicks (autocapture: the element and its text, never what is typed) and heatmaps.
  - It is bundled with the site and loads 2.5 seconds after the page, at the next idle moment, so it stays out of the first paint.
  - It runs only on `proudindian.ngo` with `PUBLIC_POSTHOG_KEY` set, so local builds, the QA scripts and `pages.dev` previews send nothing.
  - Session recording, surveys, feature flags and remote config are off, and it loads no other scripts, so the CSP only allows `https://us.i.posthog.com` in `connect-src`.

### PostHog setup

Do this once, in the website's own PostHog project (not the dashboard's):

- Copy the project API key into the repository variable `PUBLIC_POSTHOG_KEY`.
- Turn on **Cookieless server hash mode** in the project settings. Without it, PostHog drops every event the site sends.

To track a click with extra context, add `data-ph-capture-attribute-<name>="<value>"` to the element. To keep an element out, add the class `ph-no-capture`. If the analytics changes, update the privacy policy (`src/content/privacy.md`) to match.

## Search and AI agents

The site is meant to come up when someone, or an assistant answering for them, looks for weekend volunteering in Bengaluru or Bangalore.

### Volunteer guide

`/volunteer/` (`src/pages/volunteer.astro`) is the page for "weekend volunteering in Bengaluru/Bangalore". Its title leads with that phrase. The home page's title is about the NGO (`copy.yaml` → `meta`), so the two don't compete for the same search.

- It has the live sessions, what you'd do, where we meet (with the community centre), internships and a visible FAQ. The FAQ also goes out as `FAQPage` structured data.
- The old site's volunteering, FAQ and internship URLs redirect to it.
- Keep both city names in titles and descriptions: people search for both.

### Structured data

The home page carries schema.org JSON-LD (`src/lib/structured-data.ts`):

- the `NGO`: registered office, the community centre with its map pin, contacts, registrations, socials, Bengaluru/Bangalore as the area served;
- a `DonateAction` pointing at the Razorpay page;
- the `WebSite`;
- one free `Event` per upcoming session from the events feed, linking to its sign-up page.

It is built from `site.yaml`, `copy.yaml` and the feed, so there is nothing to edit by hand. The rebuild on every events change keeps the sessions current. Check it with Google's [Rich Results Test](https://search.google.com/test/rich-results) after a deploy.

### Programme pages

`/education/`, `/nutrition/` and `/community/` (`src/content/programme-pages/`) are one page per home band. They serve searches about that kind of volunteering ("Spoken English volunteering in Bangalore", "nutrition drive volunteer Bengaluru").

- **Content.** Each has what happens at a session, its own upcoming sessions, its figures from the annual reports with the year and the PDF, photos and a visible FAQ.
- **Structured data.** The page with a breadcrumb home, its `FAQPage` and its sessions' `Event`s.
- **Links.** Each home band links its page ("More about …"), and `/llms.txt` lists them under Programmes. The header and footer don't, to keep their nav short.

### The page for companies

`/csr/` (`src/pages/csr.astro`) is for "CSR NGO in Bengaluru/Bangalore" and "employee/corporate volunteering in Bengaluru".

- **Title and hero.** Its title leads with "CSR and employee volunteering in Bengaluru (Bangalore)". The CSR-1 number sits in the hero, because it is the first thing a CSR team checks.
- **Structured data.** The page, its `FAQPage`, the volunteering days as a `Service` with an `Offer` per format, and the Kalakriti sponsorships as priced `Offer`s. The home page's `NGO` carries the CSR-1 number as an `identifier`.
- **Links.** The home page links to it under the partner logos and from the "Sponsor Kalakriti" ticket. The volunteer guide's FAQ, the footer and the phone menu link to it too.

### `/llms.txt`

`src/pages/llms.txt.ts` ([llmstxt.org](https://llmstxt.org)) serves the site in plain Markdown for AI agents, built from the same content and feed. It covers:

- what Proud Indian is;
- how to volunteer;
- the upcoming sessions with their sign-up links;
- programmes and donations;
- what companies can do (linking `/csr/`);
- reports and contacts.

### Markdown for agents

The site does content negotiation, as [Cloudflare's Markdown for Agents](https://developers.cloudflare.com/fundamentals/reference/markdown-for-agents/) does, without its Pro plan.

- **Which pages.** `/`, `/volunteer/`, `/csr/`, `/kalakriti/`, the programme pages, `/privacy/`, `/terms/` and `/assistants/`.
- **Which requests.** A request whose `Accept` header asks for `text/markdown`, and likes it at least as much as `text/html`, gets the page as Markdown. The response has `Content-Type: text/markdown`, `Vary: Accept` and an `x-markdown-tokens` estimate.
- **Everyone else.** Browsers, search crawlers and a bare `*/*` get the HTML as before.
- **How it's built.** The Markdown is built beside each page (`dist/volunteer/index.md`) from the same content and feed, by the `index.md.ts` endpoints in `src/pages/` and `src/lib/page-markdown.ts`. The home page's is the same text as `/llms.txt`.
- **How it's served.** Each page links it with `<link rel="alternate" type="text/markdown">` (`Base`'s `markdown` prop), and `functions/_middleware.ts` picks it per request. Fetched directly, the `.md` files are `noindex`.
- **New pages.** A new page gets Markdown with its own `index.md.ts`, the `markdown` prop, and a `noindex` line and a `Link` block in `_headers`.

Try it with `curl -H "Accept: text/markdown" https://proudindian.ngo/volunteer/`; `bun run qa:markdown` checks it.

### API catalog

`public/.well-known/api-catalog` ([RFC 9727](https://www.rfc-editor.org/rfc/rfc9727)) lists pi-dash's public events feed (`https://dash.proudindian.ngo/api/public/events`) for agents. It includes the feed's OpenAPI description (`/api/public/openapi.json`, `service-desc`) and health check (`/api/health`, `status`). The spec lives in pi-dash next to the feed; edit this file only if the feed moves or another public API is added.

### WebMCP

In a browser with `document.modelContext`, the pages register tools for its AI agent (`src/scripts/webmcp.ts`, [WebMCP](https://webmachinelearning.github.io/webmcp/)):

- `list-volunteer-sessions` (read-only) returns the sessions on the page, as last refreshed;
- `start-volunteer-sign-up` opens a session's sign-up link;
- `fill-donation-amount` (home only) sets the donate card's amount and scrolls to it.

The person still signs up on the dashboard and presses Donate and pays on Razorpay themselves; no tool books or pays. Without the API nothing runs. `qa:behaviour` checks the tools with a stand-in `modelContext`.

### Redirects from the old site

`public/_redirects` sends every page and report PDF of the old PHP site to where it lives now (301), so links and search ranking carry over. Keep them.

- Old pages go to their section of the home page.
- Old PDFs go to the identical file in `public/reports/` (matched by SHA-256).

### Crawlers

`public/robots.txt` allows everyone except `/styleguide/` and `/brand/`. It declares [content signals](https://contentsignals.org/): `search=yes, ai-input=yes, ai-train=yes`, so search engines and AI assistants may index, quote and learn from the site.

- `ai-input` is what lets assistants use it in answers.
- To opt out of model training only, set `ai-train=no` there.

Cloudflare can still block AI crawlers before robots.txt is read (Security → Bots → "Block AI bots" / AI Crawl Control). Since 9 October 2026 every search and AI crawler is allowed. Keep Cloudflare's managed robots.txt off, or it adds its own `Content-Signal` and `Disallow` lines on top of these.

## Styling

**Tailwind CSS v4** (`@tailwindcss/vite`, CSS-first: there is no `tailwind.config.js`) on top of the brand token system from [`@proudindian/design`](#design-package-proudindiandesign).

- **Tokens** come from the package: its `tokens/*.ts` generate `theme.css` and `tokens.css`, and `src/styles/global.css` imports both.
  - `theme.css` is a Tailwind `@theme static` block. It gives you `bg-sky`, `text-ink`, `bg-surface-paper`, `text-text-muted`, `text-accent-ink`, `font-pi-display`, `font-pi-sans`, `text-15`, `text-optimist`, `leading-lede`, `tracking-heading`, `rounded-pill`, `rounded-14`, `shadow-ink-sm`, `shadow-photo`, `max-w-section`, `ease-spring` and the breakpoints.
  - `tokens.css` holds plain custom properties for things Tailwind has no namespace for. These are z-index layers, durations, loop timings, the spacing steps used by hand-written CSS, the sticker and accent treatments, and the component knobs.
  - The brand fonts are `font-pi-display` (Bricolage Grotesque) and `font-pi-sans` (Geist). `font-display` and `font-sans` are not brand tokens: `font-sans` is Tailwind's default stack. `bun run lint:css` fails on `font-display`/`font-sans` and other retired token names.
- **Breakpoints** are `--breakpoint-*`. The design is desktop-first, so overrides mostly use `max-*`:
  - `max-tab:` is phones (700px and below).
  - `max-nav:` is 1180px and below, `max-lap:` 1100px and below, and `max-pad:` 600px and below.
  - In CSS, write `@media (width < --theme(--breakpoint-tab))`. Scripts import the numbers from `@proudindian/design/tokens`.
- **Primitives** are the package's plain-class CSS (`css/primitives/`: `.pi-btn`, `.pi-chip`, `.pi-sticker`, `.pi-polaroid`, `.pi-peg`, `.pi-tape`, `.pi-ticket`, `.pi-card`, `.pi-label`, `.pi-accent`, `.pi-ln`/`.pi-doodle`), imported in `@layer components`. pi-dash's React components use exactly the same CSS. The Astro wrappers in `src/components/ui/` only apply those classes: `Button`, `Chip`, `Sticker`, `Polaroid` + `Peg`, `Ticket`, `Card`, `SectionLabel`, `AccentWord`, `Doodle` and `Img`. The package's `css/utilities.css` adds a few custom utilities: `border-line`, `border-t-line`, `border-line-dashed`, `border-t-heavy-dashed` and `sticker-outline`.
- **Sections** use utilities in their markup. What utilities express badly stays as small, token-based CSS in `src/styles/sections/`:
  - keyframes and the `html[data-motion]` gating;
  - the reveal hiding;
  - text strokes and accent shadows;
  - the sticker drop-shadow stacks, masks and clip-paths;
  - art-directed positions (the collage, stickers and seal);
  - complex grids (the hero, bands and bento);
  - JS-state styles (`.on`, `.show`, `[aria-pressed]`).
- **Order.** `src/styles/global.css` imports everything in one order, and later files win on equal specificity, so the order matters. Tailwind's preflight is deliberately left out, because the design is built on its own reset: the package's `base.css`, then the site-only `src/styles/base.css` and `images.css`. `global.css` keeps `README.md` and `scripts/` out of Tailwind's class scan, because they mention utilities the site does not use.
- **Raw colours.** Hex colours are only allowed in the package's token files (`node_modules/@proudindian/design/tokens/`). `bun run lint:css` fails on a hex anywhere in `src/` (stylesheets and `.astro` `<style>` blocks). Inline SVG doodles keep their original fills.
- **Adding a token** happens in the design repo, not here. See its README ("Adding a token"); then bump the package and reinstall.
- **Style guide:** `/styleguide/` (noindex, not in the sitemap). It shows the swatches with contrast ratios, the type scale, space, radii, lines, shadows, breakpoints and motion demos (they respect Pause), and every primitive in every variant.

### Brand kit

`/brand/` (`src/pages/brand.astro`) is for the team and the people we work with. It holds:

- the short brand rules: which file goes where, colour with HEX/RGB/CMYK to copy, contrast pairs, type, logo rules, photos, voice;
- every logo, seal, icon, doodle and font;
- the guidelines PDF;
- the marketing kit: posts, stories and covers; print flyer, leaflet, poster and standee; slides, letterhead, certificate, email signature; cards, badge and merchandise;
- the two pitch decks.

Everything downloads one by one, zipped per group, or as two kits: the brand kit and the marketing kit. One zip of everything would pass Cloudflare Pages' 25 MiB file limit, and the build fails if any zip does.

`src/lib/brand-kit.ts` lists the files and `src/pages/brand/files/[...file].ts` builds them at `/brand/files/`. They come from three places:

- **`@proudindian/design`:** the SVGs, and transparent PNGs at 512, 1024 and 2048 px rendered with sharp. The PNGs are cached in `node_modules/.astro/brand-kit/`, so only the first build after a package update renders them (about 25 s).
- **The design release's `proud-indian-brand-assets.zip`** (git installs leave these out): the guidelines PDF, the Anek fonts and the marketing kit with its `manifest.json`.
  - The build downloads the zip for the pinned version from GitHub once and caches it beside the PNGs, so builds need network the first time after a design update.
  - To build before a design release exists, point `BRAND_ASSETS_ZIP` at a local zip (from a design checkout: `zip -qr /tmp/assets.zip brand/Proud-Indian-Brand-Guidelines.pdf brand/guidelines/assets/fonts marketing/out`).
  - The email signature loads its logo from `/brand/files/office/email-signature-logo.png`, so keep that path.
- **`src/assets/decks/`:** the pitch decks (see `bun run decks`).

The kit is unlisted, not protected: anyone with the link can open it. It is not linked from the site, is noindex, is out of the sitemap and is disallowed in robots.txt. Every file gets `X-Robots-Tag`, and it has no Markdown or `llms.txt` entry.

## Design package (`@proudindian/design`)

The tokens, primitive CSS, fonts, generic reset, custom utilities, favicons and logo artwork come from the shared design system [`@proudindian/design`](https://github.com/proud-indian-ngo/design). pi-dash uses the same package.

**Installing.** The package is not published to npm; it installs from its public GitHub repo, pinned to a tag:

```jsonc
"@proudindian/design": "github:proud-indian-ngo/design#v0.6.0"
```

The package commits its built `dist/`, so the install needs no build step and no token. bun blocks the package's `prepare` script (`lefthook install`), which is expected.

**Updating.**
1. In the design repo, open a PR that bumps `version` in `package.json`, adds the CHANGELOG section and commits the rebuilt `dist/`. Merging it tags `vX.Y.Z` and publishes the release automatically.
2. Point the dependency at the new tag and run `bun install`.
3. Run `bun run design:sync` if the favicons or the share card changed.
4. Run `bun run check`. `check:design` fails on a version outside `^0.6.0` (`COMPATIBLE` in `scripts/check-design.ts`) or a `public/` brand file that differs from the package.
5. Run `bun run build`: the brand kit downloads the new release's `proud-indian-brand-assets.zip`, so the release must have it attached (the design repo's CI does this).

**Trying unreleased changes.** To try unreleased design-package changes, point the dependency at a local checkout of the design repo (`"file:<path>"`). After every change there, reinstall with `rm -rf node_modules/@proudindian && bun install --force`, because bun copies the folder at install time. Switch back to the tag before committing: CI can't see the checkout.

**What comes from the package:**

| What | Where it is used |
|---|---|
| `theme.css`, `tokens.css` | `src/styles/global.css` |
| `base.css` (generic reset) | `global.css`, before the site-only `src/styles/base.css` |
| `css/primitives/*.css` | `global.css`, one import per primitive, in cascade order |
| `css/utilities.css` | `global.css` |
| `fonts.css` and `fonts/*.woff2` | `global.css`. `src/layouts/Base.astro` preloads the files the page uses (`bricolage-grotesque-800-latin.woff2`, the static 800 display face, and `geist-latin-wght-normal.woff2`) via `@proudindian/design/fonts/*.woff2?url`, so Vite fingerprints them once and the preload URLs match the `@font-face` URLs. The variable Bricolage file is declared too, but only downloads if a page asks for another weight or width |
| `tokens` (TS) | `src/scripts/` (breakpoints, motion) and the style guide. The package's `dist/tokens` is split per module, so the client bundle gets only what it imports |
| `logo/seals/pi-seal-optimists-ring.svg` | `src/components/brand/Seal.astro` serves it as a lazy `<img>` (the seal only shows above the phone breakpoint, so phones never fetch it) |
| `logo/favicon/*`, `logo/social/og-default.png` | Copied into `public/` (see below) |
| `illustrations/outline-sprite.svg`, `illustrations/outline/manifest.json`, the `--doodle-outline-*` tokens | The margin doodles: `MarginSprite.astro` inlines the sprite once (`?raw`, only the symbols used), `MarginDoodles.astro` reads the aspect ratios, `margins.css` the line opacity and width (see [Margin doodles](#margin-doodles)) |

`global.css` imports these pieces separately rather than the package's `css/index.css`. That entry also carries the optional `.pi-brand` scope and the React-only `defaults.css`, which the site does not use.

**Favicons and the share card stay committed in `public/`.** They are `favicon.svg`, `favicon-16.png`, `favicon-32.png`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png` and `og.png`. Each is a byte-identical copy of a package file, which `check:design` enforces, and `design:sync` re-copies them. Committed copies keep `public/` complete for `astro build` run directly and for Cloudflare Pages, without a prebuild step. `public/site.webmanifest` is the site's own (description, `start_url`, absolute icon paths). The share card is rendered in the design repo (`bun run og`).

**What stays here, and why:**
- **Photos, cut-outs and scenes** (`src/assets/`, `src/components/scenes/`), the section markup and CSS, the progress ring, and the site-only base rules (`src/styles/base.css`, `images.css`). They belong to this site only.
- **The generic doodles** (`src/components/doodles/`) keep their own inline SVG. The package's `illustrations/*.svg` draw the same doodles, and its `manifest.json` maps each one to these components. But the package files were optimised with svgo: relative path data, stroke and fill set on the root `<svg>`, and the styling classes (`pi-ln`, `f2`, `ink`, `glow`, …) removed. The section CSS styles doodle internals through exactly those classes, for example `.pidx a.on .f2`, `.s-tr .gl-bird .pi-ln { stroke-width: 6 }` and `.s-don .matka .ink`. Inlining the package files, as components or at build time, would break those hooks. Edit a doodle's shape in the design repo first, then mirror it here.
- **The logo sprite** (`src/components/brand/LogoSprite.astro`, used by `Lockup.astro`). Its two `<symbol>`s are the package's `pi-lockup-compact-mono` and `pi-lockup-reversed` artwork, but the head dot is themable (`style="fill:var(--pi-accent,…)"`), and no package file has that.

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

## Motion

Motion is small modules in `src/scripts/`:
- the reveal system (`data-reveal`, `data-stagger`);
- `.loop` elements that pause off-screen;
- the wobble on stickers, the paper plane, the coin drop and the nudge hand;
- the Pause motion toggle (WCAG 2.2.2), which persists in `localStorage`.

Reduced motion turns everything off. Content is visible without JS: only `html.js-reveal[data-motion=on]` hides elements that have not revealed yet.

Motion is built to stay on the compositor (performance pass, 2026-10-08):
- **Header and hero load sequence** is CSS (`src/styles/sections/load-motion.css`, generated by `scripts/load-motion.ts`; run `bun run motion:load` after changing it). It starts with the first paint, gated on `html.js[data-motion=on]` from the inline head script, so the finished hero never paints and then vanishes on a slow phone. The reveal script only marks those elements as played and sets `html.ld-done` when the CSS animations end, so Resume never replays them. The hero lede is readable from the first frame and only rises.
- **Reveals** animate the individual `translate`/`rotate`/`scale` properties (they stack on each element's own `transform` and its sway), never `transform` with `composite: "add"`, which Chrome can't run on the compositor. SVG elements animate `transform` from their resting transform.
- **Loops** are held until the first visibility pass (`html.loops-on`), so off-screen loops don't tick on the main thread during load. The street scene's animated groups give their line width in drawing units (`--scene-k`) instead of `vector-effect: non-scaling-stroke`, which would keep them off the compositor.
- **Adaptive draw-ons** (`src/scripts/lite.ts`). The hand-drawn reveals (`stroke-dashoffset`) are the one kind of motion Chrome can't composite. On a fast device they stay drawn. On a slow one, `html.lite-draw` swaps every draw-on that hasn't played for a compositor-only left-to-right `clip-path` wipe of the drawing. That covers strings, doodles, the street scene, underlines and squiggles, and the step arrows. The checklist ticks grow in with `scaleX`, the plane's trail fades in along the flight, and the 95% ring arc fades in. The decision is made once per page load and kept for the tab in `sessionStorage`; it never switches back mid-page. It works in three steps:
  1. Device hints: cores, memory, Save-Data and connection type. These only lower the bar, never decide alone.
  2. A 300k-step timed loop at boot. Lite at ≥ 5.5ms, or ≥ 4.5ms with two hints.
  3. Otherwise, long animation frames after the first render. Lite at ≥ 120ms in the first 1.2s. Browsers without that API use the share of slow `requestAnimationFrame` intervals instead.

  Calibrated with Chrome's CPU throttling: unthrottled, 2× and 3× stay drawn; 4× and 6× switch at boot. `?draw=lite` or `?draw=full` forces a mode, `window.__piDraw` shows the inputs, and `qa:perf` checks both the decision and the wipe path. With lite on, only the drawn ticks of fast devices (and nothing else) run on the main thread.
- **Reveals are for headlines only** (about 40 elements: section heads and a few headline groups). Body copy, stats, cards, photos, forms and list rows are simply there. A hash link that jumps more than 1.5 viewports reveals the target first and scrolls instantly, so the destination is never blank.
- **Opening a dialog stays responsive.** The phone menu and the reports drawer open on the first frame. `inert` on the page behind is applied in small chunks over the next frames (`src/scripts/modal.ts`), so no single task blocks.
- **Hover effects need a real pointer.** Every `:hover` style is gated on `(hover: hover) and (pointer: fine)`, so taps never leave a stuck hover state. Buttons and cards get a short `:active` press instead.
- The paper plane's path is sampled from its Bézier curves (no `getPointAtLength`).
- The scroll backstop for reveals and loops runs at most every 100ms.
- The phone menu and the reports drawer are laid out once while the page is idle, so the first tap is cheap.

## Sound

Short interface sounds (`src/scripts/sound.ts`, `play("coin")`) play on:

- taps, toggles, the menu, the reports drawer and the FAQ;
- the swipe arrows and the stickers;
- the donate chips (a coin clink timed to the coin drop);
- the tear-off tickets;
- Gift a Smile's wish jar.

Sounds are on by default. The footer "Mute sounds" switch turns them off, saved in `localStorage` (`pi-sound-off`), independent of Pause motion.

### Sound files

The MP3s in `src/assets/sounds/` are rendered from [React Bits Sound Lab](https://reactbits.dev/tools/sound-lab) presets of the same name. Their licence is MIT + Commons Clause: fine as part of the site, not to be redistributed on their own. To add one, render the preset from Sound Lab as MP3 into `src/assets/sounds/` and add its name to `Sound`.

The tear-off ticket's paper is made in code (`src/scripts/paper.ts`):

- `tearing()` loops a crackle whose volume follows how fast the ticket is tearing, so it goes quiet when the pull holds still or goes back.
- `rip` and `snap-back` play as it comes away or springs back whole.

### Loading

Nothing loads until the pointer first moves, or a key or finger goes down. That first input sets up the audio context and fetches and decodes all the sounds (about 80KB), so the first press isn't late. The press then resumes the context.

- Leading silence (Safari keeps the MP3 encoder padding) is skipped at decode.
- The MP3s are kept out of Vite's `data:` inlining (`astro.config.ts`), since the CSP's `connect-src` does not allow fetching `data:` URLs.

### Presses

Nothing sounds without a press: not the jar's scroll-in pop, nor a wish someone else grants.

- Tactile sounds (stickers, switches, tabs, swipe arrows, the disabled donate button) go through `onPress`. It plays as a mouse or pen press goes down rather than on the release. A touch still sounds on the click, so a scroll that starts on a control stays quiet.
- An element can name its press sound in the markup (`data-press-sound="shake"`, the home page's jar).
- `onPress` hands `pick` the pressed element, so one listener can sound controls drawn later.

### Gift a Smile sounds

On `/gift-a-smile/`:

- the jar shakes as a wish is drawn, and each letter unfolds as it lands;
- putting a wish back folds;
- a filter notches;
- the card goes on and back with advance and retreat;
- the phone sheet pops open and flicks shut like the menu;
- a wish's own message clasps;
- in the thank-you, each envelope folds shut and settles into the bag.

## Scrollbars

Brand scrollbars are the site's own (`src/styles/scrollbar.css`, imported unlayered in `global.css`), on every desktop platform, macOS included. For mouse and trackpad users, the page and any scroller get a thin 8px bar on a transparent track with a solid ink pill. The pill turns sky on hover and deep sky while dragged. Firefox shows the same colours at its thin width.

Touch screens keep the native overlay scrollbar. The swipe rows and the footer photo strip show none.

**Swipe rows have arrows, not scrollbars.** The "More weekends" tickets and the Kalakriti line (`data-swipe`, `src/scripts/swipe.ts`, `src/styles/sections/swipe.css`) hide their scrollbar on every device. A round button at each end scrolls by about a card and only shows while there is more that way, so at widths where everything fits there are none. Touch swiping, the trackpad and the keyboard (the rows are focusable) work as before; the button labels are in `copy.yaml` (`volunteer.more.prev`/`next`) and `kalakriti.yaml` (`line.prev`/`next`).

**Scroll lock.** While the reports drawer or the phone menu is open, `lockScroll()` (`src/scripts/modal.ts`) puts `html.scroll-lock` (`overflow: hidden`) on `<html>`. `qa:behaviour` covers all of the following (the `lock:` rows).

- **Why `<html>`.** The lock used to be `overflow: hidden` on `body`, which never reached the viewport, and the page scrolled behind the drawer by hundreds of pixels. It never reached the viewport because `html` has `overflow-x: clip`, so the viewport takes `html`'s overflow.
- **What stays still.** Now wheel, trackpad and touch drags over the dialog or its scrim leave the page where it is. So do Space, PageDown, arrows and End with focus inside it.
- **Inside the dialog.** The drawer and the menu scroll themselves with `overscroll-behavior: contain`, and closing restores the exact scroll position.
- **No sideways shift.** With a classic scrollbar, `.scroll-gutter` (`scrollbar-gutter: stable`) keeps its gutter, so the page doesn't shift sideways.
- **Restyles.** The class change restyles only `<html>` with the brand bar or with overlay bars. With a native classic bar (macOS set to always show scroll bars), Chromium restyles the page once on lock and once on unlock.

## Margin doodles

Light outline doodles in both side gutters of every section, the closing section and the footer, on wide screens only. They are static, `aria-hidden`, and never on tablets or phones.

- **Artwork** comes from the package: `@proudindian/design/illustrations/outline-sprite.svg`, 18 `pi-outline-*` symbols. `src/components/margins/MarginSprite.astro` inlines it once at the top of the page, keeping only the symbols the scatter uses. Each doodle is `<svg class="mg-d"><use href="#pi-outline-NAME"/></svg>`.
- **Placement** is a seeded scatter (`src/components/margins/placements.ts`), with one seed per section, so every build is identical. It is checked at a 2304px reference: a minimum distance between doodles on a side, never two on the same vertical line, no left/right mirroring, and uneven vertical gaps. Each doodle has its own position across the gutter, height, size (0.7 to 1.3×) and tilt (±25°). `MarginDoodles.astro` renders one layer per section (`set`, and `tone` for the background: paper, sky or ink).
- **When they show** (`src/styles/sections/margins.css`):
  - below 1440px: none;
  - from 1440px: Volunteer, Donate, Reports, Trustees and the footer. The footer's own scatter then replaces its fixed margin set (`FooterMargins.astro`, still used below 1440px);
  - from 1600px: the second half of each side's doodles;
  - from 1800px: the programme intro, Teach, Feed, Kalakriti, Connect and the closing section;
  - from 1920px: the hero.
- **The rail column.** Four ways, Teach, Feed, Connect and Kalakriti keep a 212px no-go column at the right edge (`--mg-rail`: the programme rail and its widest label, 184px, plus air). The right-hand doodles there only appear once the strip beside the rail is wide enough.
- **Contrast** is matched to the footer's margin doodles (paper at 0.3 on ink, 2.56:1) through the package tokens:
  - ink at `--doodle-outline-on-paper` (0.42, 2.61:1);
  - ink at `--doodle-outline-on-sky` (0.47, 2.57:1);
  - paper at `--doodle-outline-on-ink` (0.3).
- **Stroke** is `--doodle-outline-stroke`, 1.4px at any size.
- **Checks.** `bun run qa:doodles` loads the page at 390, 768, 1100, 1280, 1440, 1600, 1800, 1920, 2048, 2124, 2304 and 2560px. Use `SABOTAGE=1` to see it fail. It fails if a visible doodle's box touches:
  - text, an image, a button or link;
  - a sticker, polaroid, poster or card;
  - any other SVG (the volunteer plane's flight included);
  - the rail column;
  - the header pills over the hero;
  - the viewport edge.

## Performance

`bun run qa:perf` (about 25 minutes) builds to `/tmp/pi-perf-qa/dist`, serves it with `public/_headers` and brotli on port 4400, and reports:
- **Lighthouse**, median of 5, mobile and desktop: category scores, FCP/LCP/TBT/CLS/SI and every scored audit that isn't a perfect pass;
- **frames**, at 4× and 6× CPU throttling, 390px and 1440px:
  - scenarios: the hero load, the plane, a slow scroll through the page, idle on every section, wobble, coins, the menu and the drawer;
  - "bad" frames are the ones Chrome's smoothness metric counts as dropped (over 16.7ms);
  - long tasks are over 50ms, and "anim" counts those during an animation.

It also checks the adaptive draw-ons: drawn at 1×–3×, lite at 4× and 6×, and the lite path plays as a wipe.

It exits non-zero unless both of these hold:

- Lighthouse is 100 in all four categories on both form factors. Mobile Performance 99 is accepted; set `MOBILE_PERF_MIN=100` to tighten.
- At 4×, every scenario stays under 1% bad frames with no long task during an animation.

`RUNS`, `RATES`, `WIDTHS`, `SKIP_LH`, `SKIP_FRAMES` and `SITE` narrow it down (see the script header).

**Images.** Give `Img`/`Sticker`/`Polaroid` a `phone` width (`"41vw"`, `"216px"`, `"calc(52vw - 72px)"`) whenever the phone size differs from the desktop one. Phones then get their own AVIF set, capped at 2x. So measure the rendered width at 390px rather than guessing: a `phone` value that's too big makes every phone over-download.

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
