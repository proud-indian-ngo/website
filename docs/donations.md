# Donations

Buttons deep-link to Razorpay: `https://pages.razorpay.com/proud-indian-ngo-donate?your_donation=<rupees>`, with a minimum of ₹100.

- **Below the minimum.** The total dims, and the button reads "Enter ₹100 or more" and is `aria-disabled` (clicks do nothing). A note appears once an amount is typed.
- **Another amount.** Focusing or typing in the "Or enter another amount" field deselects the presets.
- **`/donate`** redirects (302) to the same page for people and assistants who guess the URL. It lives in `public/_redirects`, so change it with `links.razorpay.base`.

## The amount parameter

The parameter name is the Razorpay item name in snake case. It is configured once, in `site.yaml` → `links.razorpay`. **If the item is renamed in Razorpay, the amount silently stops pre-filling** (it happened once: the item became "Your donation").

`bun run check:razorpay` reads the live page and fails if the parameter or the minimum no longer match. CI runs it on every deploy and flags a mismatch as a warning without blocking the deploy.

## After paying

Razorpay sends donors to `/thanks/` (`src/pages/thanks.astro`, copy in `copy.yaml` → `thanks`). This thank-you page has:

- the matka;
- what the gift does;
- the receipts they will get;
- the payment ID, when Razorpay passes `razorpay_payment_id` back;
- links to volunteering and the reports.

It is noindex and out of the sitemap. Set it in Razorpay: Payment Pages → the donate page → Settings → "Redirect to a URL after successful payment" → `https://proudindian.ngo/thanks/`.
