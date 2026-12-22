# Gift a Smile

`/gift-a-smile/` is the yearly gift drive's page, at the same address every year: what Gift a Smile is, and, while a Campaign is open, the wishlist. All state lives in pi-dash ([proud-indian-ngo/dash](https://github.com/proud-indian-ngo/dash)); the site reads it and shows it. The decisions are on [issue 51](https://github.com/proud-indian-ngo/website/issues/51) and the build spec on [issue 65](https://github.com/proud-indian-ngo/website/issues/65).

## Privacy

The page shows a child's age, neighbourhood, item and price ("A 7-year-old from Bellandur, Bengaluru wishes for a badminton set") and nothing else. No Wish has its own address, and no donor's name is on the wishlist. This repo is public: never commit a child's name, a centre or real wishlist data, in code, fixtures or screenshots. The mock's list is made up.

## The API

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

## The views

`data-when` in the markup names the views that show an element.

| Campaign | The page |
|---|---|
| none, unreachable at build, or `draft` | The story, last year's photos and, when the feed has one, the opening date. Nothing to sign up for |
| `open` | The wish jar: choose a kind of gift (or any) and how many (1, 3, 5 or 10; ten at most in one payment), pull them out, read the notes, put any or all back. Granted Wishes are listed beneath with the progress counter; a Wish someone is paying for is simply not in the jar for the moment |
| `open`, but the status endpoint fails | The jar as it was, picking paused, and a note with the general donation link. It resumes by itself |
| `closed` | "Every wish is covered", the wishlist hidden |
| `handed_over` with results | Wishes granted, split by donors, Fundraisers, companies and Proud Indian, the neighbourhoods and the photos (`img-src` in the CSP allows `https://dash.proudindian.ngo`; add the photos' origin if they are served from elsewhere) |

The page always answers 200 and always offers the general donation link.

## The wishlist

The wishlist is `src/components/gift-a-smile/WishJar.astro`. It carries its own data and script, so it can sit under another introduction later (a Fundraiser's page, a scroll story).

- **Picking reserves nothing**, since a Hold starts only at Pay.
- **Notes.** The notes in the jar are written from a template per kind of gift and describe the gift; they never speak as the child. In `gift-a-smile.yaml` → `items`, a word in the item's name picks its drawing and its line.
- **New kinds of gift.** A new kind of gift works without a change (the wrapped box and the fallback line). It can be given its own rule and drawing (`src/lib/gift-a-smile/art.ts`) later.
- **Motion.** All motion is decoration over a finished page and is skipped with Pause motion or reduced motion.

On phones (under the `tab` breakpoint, 701px), the jar, the checkout and the ending live in a full-screen sheet (`<dialog class="ga-sheet">`, `src/scripts/gift-a-smile/sheet.ts`). A launcher under How it works opens it; wider screens show the same markup in place.

- The sheet has three steps (pick, your card, your details) with a fixed bar at the bottom.
- It pushes a history entry per step, so the phone's Back steps back instead of leaving the page.
- While Razorpay Checkout is open the sheet leaves the top layer, since a modal dialog would sit above Checkout.

## The checkout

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

## Fundraisers

Fundraisers are shared pages on top of the wishlist: each contributor pays for whole Wishes through the same checkout, and the payment is counted to the Fundraiser. The pages show first names and Wish counts, never an amount.

| Address | What it is |
|---|---|
| `/gift-a-smile/f/<slug>/` | A Fundraiser's page: title, story, progress as Wishes against the goal, who has given, a company's name and logo when it has one, and the wishlist beneath. Fundraisers are created after the build, so one static page (`src/pages/gift-a-smile/f/index.astro`) serves them all. `functions/gift-a-smile/f/[[path]].ts` answers every slug with it, asks pi-dash (1.5s at most, and the answer is kept in Cloudflare's cache for a minute, so a shared link asks once a minute rather than once a view) and writes the title and progress into the title and share tags, since link previews run no scripts; an unknown slug gets the page with a 404. The browser script reads the slug from the address and fetches `GET /fundraisers/:slug`. The wishlist only shows while the Fundraiser is `live`, and a Basket made there carries `fundraiser: { slug, showAs }`. `noindex`. With `astro dev`, which runs no Functions, use `/gift-a-smile/f/?s=<slug>` |
| `/gift-a-smile/fundraise/` | Starting one: name, email, phone, title, story, goal in Wishes, a Turnstile token, `POST /fundraisers`. pi-dash emails the organiser their link. The form is only there while the wishlist is open and `PUBLIC_TURNSTILE_SITE_KEY` is set |
| `/gift-a-smile/fundraise/manage/#t=<token>` | The organiser's page, opened from that email: state, the link to share, who has given, a form for the title and story (`PATCH`, approved again; a `409` because the page was closed elsewhere reloads it as closed), and closing the page. The token is in the fragment, so it never reaches a server log or a referrer; the page reads it once, takes it out of the address before anything else runs, keeps it in memory only (a reload needs the emailed link again) and loads no PostHog. Its headers are the site's own, without the Turnstile and Razorpay allowances. `noindex` |

pi-dash must email the organiser `https://proudindian.ngo/gift-a-smile/fundraise/manage/#t=<token>` and share `https://proudindian.ngo/gift-a-smile/f/<slug>/`.

## Across the site

Gift a Smile also shows up on other pages:

- The community page's Gift a Smile card and the home page's marquee link to `/gift-a-smile/`.
- While the wishlist is open, the Donate section carries a line with the closing date and a link (`copy.yaml` → `donate.giftASmile`), and `/llms.txt` says the same. "Open" is as of the build, which pi-dash triggers when that changes.
- The home page also gets a paper tag on the hero's Gift a Smile girl (`hero.giftASmile`).
- Before Volunteer, the home page also gets a band with the wish jar (`GiftASmileBand.astro`, `giftASmile`). It is filled at build time, pops its lid once it scrolls in and lets folded notes slip out on a loop.
- Every page's header and phone menu lead with a Gift a Smile link (`nav.giftASmile`, `menu.giftASmile`), except `/gift-a-smile/` itself.

`qa:gift-a-smile` checks that all of these show only while the wishlist is open.

The page has its share image (`og.yaml` → `gift-a-smile`, shared with the Fundraiser pages). It also has its Markdown for agents (`src/pages/gift-a-smile/index.md.ts`): the state, the number of wishes and their price range, how it works and the links. It never lists the wishes; no tool lists them or starts a payment either. The assistants' own tools (the "about" answer and the donation link in ChatGPT and Claude) are served by pi-dash, not by this repo.

## The film

`gift-a-smile.yaml` → `film` is the promotional film's slot. With `src` empty it is the poster photo with a "coming" note. To fill it, put an `.mp4` under `public/` and its path in `src`, and the slot plays it.

## Testing locally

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
