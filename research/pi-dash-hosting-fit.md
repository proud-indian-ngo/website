# What pi-dash can host for the wishlist

Research for [#52](https://github.com/proud-indian-ngo/website/issues/52), part of the Gift a Smile map ([#51](https://github.com/proud-indian-ngo/website/issues/51)). Sources are the pi-dash repository (proud-indian-ngo/dash) and this repository, read on 9 December 2026. Paths starting `apps/`, `packages/` or `docs/` are in pi-dash unless they say otherwise.

## Answer

pi-dash already owns most of what sits behind a wishlist payment: a Postgres database, a verified Razorpay webhook that turns captured payments into donor records and contributions, automatic 80G receipts by email and WhatsApp, a job queue, admin screens with fine-grained permissions, a DPDP collection trail, and a proven pattern for feeding the static website (a public JSON endpoint plus a rebuild dispatch). It has none of the wishlist itself: no Campaign, Wish or Fundraiser model, no way to create a Razorpay order (its Razorpay client only reads payments, refunds and settlements), no reservation or hold logic, and no public donor-facing write endpoints. Donors are finance records (parties), not users, so a Fundraiser creator has no account type to sign in with today. Hosting the wishlist in pi-dash means adding those pieces to an app built as an authenticated, real-time staff tool, and making checkout depend on the dashboard's single self-hosted deployment.

## Stack, database and hosting

- **App.** One full-stack TanStack Start app (`apps/web/`) on Nitro, in a Bun and Turborepo monorepo. Server functions live in `apps/web/src/functions/`, API routes in `apps/web/src/routes/api/` (`project-structure.md`).
- **Data.** PostgreSQL 17+ (production runs 18) through Drizzle (`packages/db`). Browsers sync through Rocicorp Zero: a separate zero-cache service replicates a Postgres publication to clients over WebSockets. Server-only data lives in a `private` schema kept out of that publication (`DEPLOYMENT.md`, `docs/architecture/data-layer.md`). Money is stored as `bigint` paise (`docs/architecture/finance-and-programmes.md`).
- **Hosting.** Docker images deployed with Dokploy on the trust's own server, behind Cloudflare. The web app is a Dokploy Application with rolling, start-first deploys on every push; Postgres, zero-cache and a PDF signing service run in a Compose stack deployed by hand (`DEPLOYMENT.md`, "Running"). Files go to Cloudflare R2, photos to a self-hosted Immich.
- **Other services.** Resend for email, the WhatsApp Cloud API (with a self-hosted gateway for groups and polls), Razorpay, PostHog for logs and errors, Leegality for Aadhaar eSign (`DEPLOYMENT.md`).

## Public, unauthenticated surface

Almost everything sits behind the `_app` session gate (`apps/web/src/routes/_app.tsx`). The exceptions show what public hosting would build on:

| Route | What it is |
|---|---|
| `GET /api/public/events` (`apps/web/src/routes/api/public/events.ts`) | The website's events feed: JSON, `Access-Control-Allow-Origin: *`, an in-process TTL cache, browser caching for 5 minutes, and a per-IP rate limit of 60 a minute (`docs/architecture/caching.md`) |
| `/kalakriti/$year/schedule` | A public page rendered by the app, richer when signed in |
| `/verify/r/$receiptId` | Public donation receipt verification from a signed QR link |
| `/register`, `/unsubscribe`, `/privacy-consent` | Volunteer sign-up (18+, with notice and consent, Turnstile-checked) and email preferences (`docs/architecture/auth.md`) |
| `POST /api/razorpay/webhook`, `/api/email/webhook`, `/api/whatsapp/...` | Signed webhooks from Razorpay, Resend and Meta |
| `/api/mcp` | The MCP server for ChatGPT and Claude, rate-limited per IP (`docs/architecture/assistants.md`) |

There is no public endpoint that accepts a write from an anonymous visitor other than registration, and the Turnstile widget is registered for the dashboard's own domain only (`docs/architecture/auth.md`, "Bot checks"). The public pages it does render are TanStack routes inside the staff app, not a marketing site.

## Payments, Razorpay and donors

pi-dash is the trust's donor CRM and operational sub-ledger (`docs/architecture/finance-and-programmes.md`).

- **Razorpay ingestion is built.** `apps/web/src/routes/api/razorpay/webhook.ts` verifies the signature, handles `payment.captured`, `order.paid`, `refund.processed` and `settlement.processed`, stages each payment in `private.import_row` and enqueues a sync job keyed by payment ID. A 6-hourly reconcile and a "Sync now" button catch missed deliveries (`docs/architecture/finance-income.md`, "Razorpay ingestion"; `apps/web/src/lib/razorpay/`).
- **Every captured payment is treated as a donation.** The account takes only donations (a founder decision), so each payment becomes a contribution against a donor party matched or created from the payment's notes (`finance-income.md`). The donor's name, PAN and address are read from configurable Razorpay `notes` keys (`apps/web/src/lib/razorpay/notes-keys.ts`); other notes keys are not kept.
- **No order creation.** The Razorpay client (`apps/web/src/lib/razorpay/api.ts`) only fetches and lists payments, refunds and settlements. The website's Donate button deep-links to a Razorpay Payment Page (this repo's `README.md`, "Donations"); nothing in either repo creates orders or opens Razorpay Checkout.
- **Contributions can be tagged.** A contribution carries a fund, a programme and an optional project (`packages/db/src/schema/income.ts`), so a Campaign could map to a project for accounting. There is no link from a contribution to a campaign item such as a Wish.
- **Refunds and settlements** are applied from Razorpay events; manual refunds are not built (`finance-income.md`, "Refunds").
- **Receipts.** An automatic 80G receipt is issued at once and sent to the donor by email and WhatsApp after a one-hour cooling-off window (`docs/architecture/finance-receipts-and-returns.md`). Donor tax data feeds the donations return (Form 113).
- **No campaign concepts.** No table or module for campaigns, wishes, fundraisers or supporter pages. "Campaign" and "Fundraiser" appear only as column names in the give.do payout import (`apps/web/src/lib/give-do-payout/fields.ts`), and "fundraising" only as a Kalakriti team role.

## Admin screens and roles

- Roles: `super_admin`, `admin`, `finance_admin`, custom roles managed in the UI, `volunteer` and `unoriented_volunteer`, plus a technical `external_user` for Kalakriti (`docs/architecture/authorization.md`). Permissions are a registry in `packages/db/src/permissions.ts`, enforced in Zero mutators, route guards and server functions.
- Admin screens exist for income, donors, imports, bank statements, receipts, grants, budgets, jobs, notification delivery, data requests and integrations (Settings, Integrations holds the Razorpay setup). New tables follow a documented data-table pattern (`project-structure.md`, "Adding a new table").
- Donors are `party` rows with a donor role, not users. Logins are for volunteers and staff.

## Email, WhatsApp and jobs

- **Notifications** go through `packages/notifications`: an in-app inbox, email through Resend (React Email templates in `packages/email`) and WhatsApp through Meta's Cloud API with approved templates, with batching, digests, topic preferences and unsubscribe (`docs/architecture/notifications.md`). These are built for users; donors get receipts only.
- **Jobs**: pg-boss in Postgres (`packages/jobs`), with retries, a dead-letter queue, idempotency and singleton keys, cron schedules in IST, and a Jobs admin page (`docs/architecture/jobs.md`). A hold-expiry or "release unpaid Wish" job would fit this directly.

## How it feeds the website today

- The website build fetches `GET https://dash.proudindian.ngo/api/public/events`, validates it, and renders sessions into static HTML; the browser re-fetches on load and re-renders if the data changed (this repo's `README.md`, "Events").
- pi-dash's `sync-public-events-deploy` job checks the feed every 5 minutes and, on a change, sends an `events-changed` `repository_dispatch` to this repo through a fine-grained GitHub token, which triggers a rebuild in `.github/workflows/ci.yml`; a nightly rebuild is the backstop (`packages/jobs/src/handlers/sync-public-events-deploy.ts`, `DEPLOYMENT.md`).
- The same pattern would serve a Wish list: a public, cacheable, personal-data-free JSON feed for the build plus a live browser fetch for availability. A rebuild takes minutes, so "taken" state must come from the live fetch, not the build.

## Personal data handling

- Donor contact and ID data lives in the `private` schema, never replicated to browsers; identifiers such as PAN are AES-GCM encrypted, and revealing one is audited (`finance-income.md`, "Parties and donors").
- Every donor has a `private.collection_event` recording the DPDP basis and the notice version shown; for Razorpay payments the notice is the Payment Page's terms, and changing that wording needs a new version in code (`finance-income.md`, "Collection records").
- The dashboard sends donors nothing but receipts; any appeal or update needs its own recorded consent and a withdrawal path (`finance-income.md`, `finance-and-programmes.md`, "Data protection and retention classes").
- Data rights (access, correction, erasure) run through `/data-requests` and self-service for users; retention jobs prune logs and import payloads, with financial evidence kept ten years (`docs/architecture/auth.md`, "Data rights").
- No data model exists for children. A Wish would put a child's first name, age and wish in pi-dash for the first time, and a donor's message to a named child is new personal data with its own retention and access questions.

## What hosting the wishlist in pi-dash would involve

**Wish state.** New tables for Campaign, Wish (child first name, age, wish text, price, status) and a reservation or hold with an expiry, plus a pg-boss job to release expired holds. One donor per Wish needs a database-level guard (a unique active claim per Wish), which Postgres handles well. An admin screen to load Wishes, mark them bought and handed over, and print messages fits the existing data-table and permission patterns. The public list would be a new `/api/public/...` endpoint modelled on the events feed, with CORS for the website.

**Razorpay.** The webhook and contribution pipeline already exist, so a Wish payment would become a receipted donation with no new accounting work, provided the payment's notes carry the donor fields the importer reads. Missing: a public endpoint that validates the basket, places holds, creates a Razorpay order (a new API call, since the client is read-only today) and returns it to Checkout on the website; and a step in the sync path that links the captured payment to its Wishes and stores the per-child messages. Because the account treats every payment as a donation, Wish payments fit that rule, but they would arrive on the same webhook as Payment Page gifts and need a reliable marker (order notes or a reference) to tell them apart. A new public form would also need its own DPDP notice version and collection record, since today's notice is the Payment Page's terms.

**Fundraiser pages.** Nothing exists. A Fundraiser needs a public page per fundraiser, a creator identity (donors have no logins; registration is for volunteers aged 18 and over with volunteer consent), moderation, progress totals and sharing. The app's public pages are routes inside the authenticated, Zero-synced SPA, so Fundraiser pages would either be built there as a new public area or rendered by the website from a pi-dash API.

**Operational risks to weigh.**

- Checkout would depend on the dashboard's single self-hosted deployment and its Postgres; the static website on Cloudflare Pages does not. A dashboard deploy or outage during the season would stop wishlist payments.
- Anonymous write endpoints (holds, orders) are new attack surface for an app whose writes are otherwise session-checked; they would need their own bot check (the Turnstile widget is registered for the dashboard domain only) and the existing per-IP rate limiter.
- The finance rules (donor matching, receipting, Form 113) are mature and founder-approved; Wish payments would inherit them, which is the main argument for pi-dash.

## What this repository has server-side

- One Cloudflare Pages Function, `functions/_middleware.ts`, which serves each page's Markdown to agents that ask for `text/markdown`. `public/_routes.json` keeps assets away from it so page requests stay within the Free plan's 100,000 Function requests a day (`README.md`, "Deploying to Cloudflare Pages").
- No `wrangler.toml`, and no D1, KV, R2 or other bindings; the Function only uses the `ASSETS` binding Pages provides. Deploys run `wrangler pages deploy` from GitHub Actions (`.github/workflows/ci.yml`); Cloudflare's Git integration is not used.
- No secrets or server-side Razorpay code; Donate is a deep link to the Payment Page, checked by `bun run check:razorpay`.

Adding Wish state here would mean adding a database binding, secrets for Razorpay, order and webhook Functions, and an admin surface, none of which exist, and would put donor records outside pi-dash's finance pipeline unless payments still flow to its webhook.

## Could not determine

- Whether the Razorpay account can carry a second webhook for wishlist events, or whether one webhook must serve both; that is account configuration, not code.
- The dashboard's uptime record and whether the web app runs more than one replica; the docs describe rolling deploys but not replica count.
- Whether the founder's "every payment is a donation" rule was meant to cover campaign payments with a gift attached; it reads as covering them, but nothing in the code anticipates them.
