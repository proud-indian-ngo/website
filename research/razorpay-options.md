# Razorpay options for paying for chosen Wishes

Research for [#53](https://github.com/proud-indian-ngo/website/issues/53), part of the Gift a Smile map [#51](https://github.com/proud-indian-ngo/website/issues/51). Sources read December 2026. Items marked **(unverified)** could not be confirmed from a primary source.

## Answer

Use the **Orders API with Standard Checkout**, backed by a small server that owns the Wish inventory. The server reserves the chosen Wishes atomically, creates one Razorpay order for the cart, and marks the Wishes paid when a signed `order.paid` webhook arrives. Per-child messages, PAN and address live in our own database, not in Razorpay `notes`, which hold only a cart ID. Cloudflare Pages Functions with a D1 database can do all of this (the site already runs one Pages Function, `functions/_middleware.ts`); the same design works in the pi-dash app if the team would rather keep data there.

Payment Pages, Payment Buttons and Payment Links cannot reserve a Wish before payment or carry a message per child, so none of them prevents double-selling on its own. Payment Links also need a server to create them, which removes their only advantage. The cost of the recommended route is that Razorpay's built-in 80G receipts are documented only for Payment Pages and Payment Buttons, so Proud Indian would issue 80G receipts itself (or keep using the existing Payment Page flow for those).

Fees are the same for every option: 2% plus 18% GST per successful domestic payment, UPI included, with no published NGO discount.

## Comparison

| | Payment Pages | Payment Buttons | Payment Links | Orders API + Standard Checkout |
|---|---|---|---|---|
| Server needed | None | None | Yes, to call the API with the key secret | Yes, to create orders, verify signatures, take webhooks |
| Per-wish IDs | Only as one price item per Wish (hundreds, set up by hand) | Amount prefill only | `notes` (15 pairs), `reference_id` (40 chars) | `notes` (15 pairs), `receipt` (40 chars), plus our own DB |
| Message per child | One shared set of custom fields, not per item | Same | Not in the hosted form | Our own form and DB |
| Prevent double-selling | Item stock of 1; race and decrement behaviour undocumented | No | `expire_by` (min 15 min); late payments after expiry undocumented | Server-side hold plus order capture window; late payments land as uncaptured and auto-refund |
| Confirmation | `payment.captured`, `order.paid` webhooks | Webhooks | `payment_link.paid` | `order.paid` webhook plus checkout signature |
| PAN and address | Custom fields | Donations button has a "PAN Number" field type | Not in the hosted form | Our own form |
| Razorpay 80G receipts | Yes | Yes | Not documented | Not documented |
| UPI | Yes | Yes | Yes | Yes |

## Per-option findings

### Payment Pages (today's Donate flow)

- Hosted, no code, paid by card, netbanking, UPI, Pay Later and wallets ([Payment Pages](https://razorpay.com/docs/payments/payment-pages/)).
- Price fields can be a fixed amount, an item with quantity, or a customer-decided amount, and each can have "Units Available in Stock" set to a limited quantity; Email and Phone are mandatory fields; other custom fields such as "Single Line Text" can be added; a page can redirect to a URL after payment and can have an expiry date ([Create a Payment Page](https://razorpay.com/docs/payments/payment-pages/create.md)).
- When a mandatory price item runs out the page becomes inactive; an out-of-stock optional item still shows but cannot be bought ([Payment Pages FAQs](https://razorpay.com/docs/us/payments/payment-pages/faqs?preferred-country=US)). Whether stock is decremented at authorisation or capture, and what happens when two donors pay for the last unit at once, is **(unverified)**.
- Webhooks: `payment.authorized`, `payment.captured`, `payment.failed`, `order.paid` ([Subscribe to Webhooks](https://razorpay.com/docs/payments/payment-pages/subscribe-to-webhooks)). There is no `payment_page.paid` event, and whether custom-field values appear in the payload `notes` is **(unverified)**.
- 80G: Payment Pages support automated and manual receipts with the NGO's 80G details, configured by enabling 80G details, entering the NGO's information and uploading the signatory's signature; receipts go by email (PDF) and SMS ([Razorpay blog: 80G receipts](https://razorpay.com/blog/accept-online-donations-with-80g-receipts/)). The page create guide links to the same feature for NGOs ([Create a Payment Page](https://razorpay.com/docs/payments/payment-pages/create.md)).
- Fit: modelling several hundred Wishes as stock-1 items on one page is manual, exposes the list on Razorpay, gives no per-child message and has undocumented race behaviour. Good for general donations, poor for the wishlist.

### Payment Buttons

- One embed snippet on the website, same payment methods ([Payment Button](https://razorpay.com/docs/payments/payment-button/)).
- The host page can prefill only amount fields, through `data-prefill.amount.<label>` attributes on the embed script; notes and other fields are not documented as settable ([Prefill Amount Fields](https://razorpay.com/docs/payments/payment-button/manage/prefill-amount-fields.md)).
- The Donations button supports custom fields including a "PAN Number" field type, preset or donor-entered amounts, and links to 80G receipts ([Donations Button](https://razorpay.com/docs/payments/payment-button/donations.md)). The 80G receipt setup ("Issue 80-G Receipts", "Manage 80-G", signature upload, automated or manual receipts by email and SMS) is documented for buttons ([80G receipts](https://razorpay.com/docs/payment-button/receipt-80g/)). Whether the PAN field validates format is **(unverified)**.
- Fit: no way to tie a payment to specific Wishes or reserve them. Not suitable for the wishlist.

### Payment Links

- Created through the API: `amount` (INR minimum 100 paise), `reference_id` unique and at most 40 characters, `description` up to 2048, `notes` "Maximum 15 key-value pairs, 256 characters (maximum) each", `callback_url`, `accept_partial` (default false), `expire_by` at least 15 minutes ahead and at most six months ([Create a Standard Payment Link](https://razorpay.com/docs/api/payments/payment-links/create-standard/)). Creating one needs the API key secret, so a server is required.
- Webhooks: `payment_link.paid`, `payment_link.partially_paid`, `payment_link.cancelled`, `payment_link.expired`; paid events carry the `payment_link`, `order` and `payment` entities with notes ([Payment Links webhooks](https://razorpay.com/docs/webhooks/payloads/payment-links/)). Links can be cancelled by API ([Cancel a Standard Payment Link](https://razorpay.com/docs/us/api/payments/payment-links/cancel-standard)).
- What happens to a payment authorised after a link has expired is **(unverified)**; no Razorpay page describes it.
- Fit: needs the same server as Orders, adds a redirect to a Razorpay-hosted page, and has a 15-minute minimum expiry. No advantage over Orders here.

### Orders API with Standard Checkout

- Create order: `amount` in paise, `currency`, `receipt` "maximum length of 40 characters and has to be unique", `notes` "Maximum 15 key-value pairs, 256 characters (maximum) each". Statuses go `created`, `attempted`, `paid`; once `paid`, "no further payments are accepted" ([Create an Order](https://razorpay.com/docs/api/orders/create/)). There is no order expiry parameter.
- Notes limits disagree within Razorpay's docs: descriptions say 256 characters per pair, while the update endpoint's errors say keys up to 255 and values up to 512 ([Update an Order](https://razorpay.com/docs/api/orders/update/)). Either way, 15 pairs cannot hold several Wishes with a message each, so store them in our DB and put only a cart ID in `receipt` and `notes`.
- Checkout: the server creates the order, the browser opens Checkout with `order_id`, `prefill` (name, email, contact) and `notes`; on success the handler gets `razorpay_payment_id`, `razorpay_order_id`, `razorpay_signature`. The server must verify `hmac_sha256(order_id + "|" + razorpay_payment_id, key_secret)` against the signature, using its own stored order ID. Webhooks are recommended as the main confirmation. A `timeout` option (seconds) closes Checkout after a limit ([Standard Checkout integration steps](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/)).
- Webhooks: `payment.authorized`, `payment.captured`, `payment.failed`, `order.paid`. `order.paid` carries both order and payment entities; a `payment.failed` can be followed by `payment.captured` for the same transaction (for example a UPI retry), so a failure is not final ([Payment webhooks](https://razorpay.com/docs/webhooks/payments/)).
- Webhook signature: HMAC-SHA256 of the raw body with the webhook secret, in `X-Razorpay-Signature`; do not parse the body before verifying; deduplicate on `x-razorpay-event-id`; delivery order is not guaranteed ([Validate and test webhooks](https://razorpay.com/docs/webhooks/validate-test/)).
- Capture window per order: `payment.capture` (`automatic` or `manual`), `automatic_expiry_period` in minutes with a minimum of 12, `manual_expiry_period` default and maximum 7200 minutes and at least the automatic period, `refund_speed` ([Capture settings via API](https://razorpay.com/docs/payments/payments/capture-settings/api/)). Order-level values override the Dashboard settings; payments not captured in the window are refunded automatically ([Capture settings](https://razorpay.com/docs/payments/payments/capture-settings/)).
- Late authorisation: under 0.5% of payments; late payments that are not captured are auto-refunded "within 5 working days"; a `payment.authorized` webhook signals one; with Orders, an extra payment on an already-paid order is refunded ([Handle late authorised payments](https://razorpay.com/docs/payments/payments/late-authorisation/handle)).
- Fit: the only option where our server decides, before payment, which Wishes the money is for, and can refuse a late payment for a Wish that has gone to someone else.

## Cross-cutting questions

### Double-selling

With Orders the sequence is:

1. Donor submits the cart. The server atomically holds the Wishes (say 30 minutes) and records cart, messages, PAN and address.
2. Server creates the order with `receipt` = cart ID, `notes.cart_id`, and `payment.capture = automatic` with `automatic_expiry_period` shorter than the hold (minimum 12 minutes). Checkout gets a `timeout` shorter still.
3. `order.paid` webhook (verified, deduplicated) marks the held Wishes paid.
4. A payment authorised after the automatic window stays uncaptured. On its `payment.authorized` webhook the server captures it if the cart's Wishes are still free or still held for that cart, and otherwise leaves it to auto-refund, or offers the donor other Wishes or the general fund (the map already says general funds cover unpicked Wishes).
5. Holds expire by time; expired holds can be released lazily on the next read, so no cron is required.

### Abandoned and failed payments

An abandoned Checkout leaves the order in `created` or `attempted` and sends no webhook ([Create an Order](https://razorpay.com/docs/api/orders/create/)), so the hold's expiry is what frees the Wishes. Treat `payment.failed` as provisional ([Payment webhooks](https://razorpay.com/docs/webhooks/payments/)).

### Refunds

Refunds API: full or partial, `normal` (5 to 7 working days) or `optimum` (instant where possible), up to 15 notes, not possible for payments older than six months ([Create a normal refund](https://razorpay.com/docs/api/refunds/create-normal/)). Captured payments are refunded only when we start a refund or lose a dispute; Razorpay auto-refunds only uncaptured payments ([Auto-refunds](https://razorpay.com/docs/us/payments/refunds/auto-refunds)). The pricing page says there are no refund fees ([Pricing](https://razorpay.com/pricing/)); whether the original platform fee is returned on refund is **(unverified)**.

### PAN, address and 80G receipts

- Razorpay's 80G receipt feature is documented for Payment Pages and Payment Buttons only ([blog](https://razorpay.com/blog/accept-online-donations-with-80g-receipts/), [button guide](https://razorpay.com/docs/payment-button/receipt-80g/)). Nothing documents it for Orders or Payment Links **(unverified that it is absent)**.
- Razorpay's own guidance lists the donor's full name and PAN, the NGO's name and registered address, the 80G registration number and validity, the donation date and the signatory's signature as required on an 80G receipt ([blog](https://razorpay.com/blog/accept-online-donations-with-80g-receipts/)). Confirm current requirements, including annual donor statements, with the NGO's auditor **(not checked against Income Tax sources)**.
- With Orders, Checkout `prefill` covers only name, email and contact ([integration steps](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/)), so the cart form collects PAN and address and the server stores them (personal data: covered by the privacy policy and DPDP handling, out of scope here).

### UPI

UPI is listed for Payment Pages and Payment Buttons ([Payment Pages](https://razorpay.com/docs/payments/payment-pages/), [Payment Button](https://razorpay.com/docs/payments/payment-button/)), Payment Links support a UPI-only link type ([Create a Standard Payment Link](https://razorpay.com/docs/api/payments/payment-links/create-standard/)), and Standard Checkout shows the account's enabled methods, with UPI orderable first ([Configure payment methods](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/configure-payment-methods/)).

### International cards

International cards are off until activated: activation is under Account & Settings, International payments, needs completed KYC, site policies (terms, privacy, refund and cancellation, shipping) and banking-partner approval, and a toggle on the same page disables them ([International cards](https://razorpay.com/docs/payments/international-payments/international-debit-credit-cards/)). Keeping them off needs no code. Checkout can also restrict cards by network, issuer, BIN or type, but a "domestic only" filter is not documented **(unverified)** ([Configure payment methods](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/configure-payment-methods/)). Without FCRA registration an NGO should not accept foreign contributions; the legal detail was not checked here **(unverified)**.

### Fees

- 2% platform fee per successful domestic payment, all instruments including UPI; up to 3% for international cards; 18% GST on the fee; no setup fee, AMC or refund fee ([Pricing](https://razorpay.com/pricing/)). On a ₹500 Wish that is ₹10 plus ₹1.80 GST.
- UPI has zero MDR but Razorpay still charges its platform fee ([Pricing](https://razorpay.com/pricing/)).
- No NGO pricing: "NGOs typically access the same standard rates"; custom pricing is offered above ₹5 lakh a month in volume ([Razorpay blog, 9 July 2026](https://razorpay.com/blog/payment-gateway-pricing-for-schools-edtech-ngos-and-government-bodies-in-india/)). Fees are the same whichever product is used **(per the pricing page, which does not distinguish products)**.

## Cloudflare

- **Pages Functions can do it.** They are billed as Workers requests (100,000 a day shared on the free plan; static assets stay free and unlimited) ([Pages Functions pricing](https://developers.cloudflare.com/pages/functions/pricing/)). Secrets bindings hold the key secret and webhook secret ([Pages bindings](https://developers.cloudflare.com/pages/functions/bindings/)). Creating an order is a `fetch` to Razorpay's REST API with Basic auth **(standard REST; no Workers-specific Razorpay SDK checked)**.
- **HMAC verification:** Web Crypto supports HMAC `sign` and `verify` ([Web Crypto](https://developers.cloudflare.com/workers/runtime-apis/web-crypto/)); Cloudflare's example imports a key with `{ name: "HMAC", hash: "SHA-256" }` and calls `crypto.subtle.verify("HMAC", ...)` ([Signing requests example](https://developers.cloudflare.com/workers/examples/signing-requests/)). `crypto.subtle.timingSafeEqual` is available for comparing hex digests ([Web Crypto](https://developers.cloudflare.com/workers/runtime-apis/web-crypto/)). Razorpay sends hex signatures, so decode hex to bytes before `verify`, or compare hex digests with `timingSafeEqual`.
- **D1 fits the reservation.** "Each individual D1 database is inherently single-threaded, and processes queries one at a time" ([D1 limits](https://developers.cloudflare.com/d1/platform/limits/)), and `batch()` runs statements "in one SQLite transaction" with all-or-nothing rollback; explicit `BEGIN` is rejected, and an `UPDATE` matching no rows does not roll the batch back ([D1 Database API](https://developers.cloudflare.com/d1/worker-api/d1-database/)). So a hold is one conditional `UPDATE ... WHERE id IN (...) AND available` and a check that the changed-row count equals the cart size, releasing and returning a conflict if not. Free plan: 10 databases, 500 MB each ([D1 limits](https://developers.cloudflare.com/d1/platform/limits/)).
- **KV does not.** It is eventually consistent, changes can take 60 seconds or more to propagate, and it "is not ideal for applications where you need support for atomic operations" ([How KV works](https://developers.cloudflare.com/kv/concepts/how-kv-works/)).
- **Durable Objects would work but cost more setup.** They offer "transactional, strongly consistent, and serializable storage" and SQLite-backed ones are on the free plan ([Durable Objects](https://developers.cloudflare.com/durable-objects/)), but a Pages project cannot define one: "You must create a Durable Object Worker and bind it to your Pages project" ([Pages bindings](https://developers.cloudflare.com/pages/functions/bindings/)). D1's single-threaded writes already give the needed serialisation at this scale.
- Cron Triggers are documented for Workers ([Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/)); support in Pages Functions is **(unverified)**. Lazy expiry of holds avoids needing one.

## Fundraisers

Fundraisers have no inventory, so the same Orders flow works with `notes.fundraiser_id` and no hold; the webhook adds the contribution to the Fundraiser's total. A Payment Page per Fundraiser would need manual creation in the Dashboard; a public API for creating Payment Pages was not found **(unverified)**.

## What would change the recommendation

- **If the team will not run any server code** (neither Pages Functions nor pi-dash), the fallback is one Payment Page with a stock-1 item per Wish and Razorpay's 80G receipts, accepting manual setup, no per-child message field (one free-text field, matched by hand) and the undocumented race on the last unit. Test the stock behaviour in test mode first.
- **If Razorpay's 80G receipts must be used**, keep Orders for the wishlist and confirm with Razorpay support whether receipts can be enabled for Standard Checkout payments; otherwise generate receipts from our DB.
- **If the data should live with volunteers and events**, put the same design in pi-dash instead of Pages Functions; nothing above depends on Cloudflare beyond the store choice, and pi-dash's own database replaces D1 if it supports a transactional conditional update.
- **If volume passes ₹5 lakh a month**, ask Razorpay for custom pricing.
