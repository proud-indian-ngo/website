interface ImportMetaEnv {
  /** pi-dash public events API. Unset: the site shows no sessions (the poster points to the dashboard) and does not refresh. */
  readonly PUBLIC_EVENTS_URL?: string;
  /** pi-dash's Gift a Smile API, up to and including its prefix (https://dash.proudindian.ngo/api/gift-a-smile). Unset:
   *  /gift-a-smile/ is the "before opening" story without a date. */
  readonly PUBLIC_GIFT_A_SMILE_API?: string;
  /** Cloudflare Turnstile site key for proudindian.ngo (public), for the Gift a Smile checkout and the Fundraiser
   *  form. Unset: the wishlist shows, but paying is not offered. */
  readonly PUBLIC_TURNSTILE_SITE_KEY?: string;
  /** PostHog project API key (public). Unset: no product analytics. Sent only from proudindian.ngo itself. */
  readonly PUBLIC_POSTHOG_KEY?: string;
  /** Canonical origin, default https://proudindian.ngo */
  readonly PUBLIC_SITE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
