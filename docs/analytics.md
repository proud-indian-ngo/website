# Analytics

Two kinds, both cookieless:

- **Cloudflare Web Analytics** counts visits: page views, referrers, countries, devices and Core Web Vitals. It is enabled in the Cloudflare dashboard, which injects its beacon.
- **PostHog** (`src/scripts/analytics.ts`) shows what people do: time on page and scroll depth (from `$pageleave`), page-to-page paths, sessions, clicks (autocapture: the element and its text, never what is typed) and heatmaps.
  - It is bundled with the site and loads 2.5 seconds after the page, at the next idle moment, so it stays out of the first paint.
  - It runs only on `proudindian.ngo` with `PUBLIC_POSTHOG_KEY` set, so local builds, the QA scripts and `pages.dev` previews send nothing.
  - Session recording, surveys, feature flags and remote config are off, and it loads no other scripts, so the CSP only allows `https://us.i.posthog.com` in `connect-src`.

## PostHog setup

Do this once, in the website's own PostHog project (not the dashboard's):

- Copy the project API key into the repository variable `PUBLIC_POSTHOG_KEY`.
- Turn on **Cookieless server hash mode** in the project settings. Without it, PostHog drops every event the site sends.

To track a click with extra context, add `data-ph-capture-attribute-<name>="<value>"` to the element. To keep an element out, add the class `ph-no-capture`. If the analytics changes, update the privacy policy (`src/content/privacy.md`) to match.
