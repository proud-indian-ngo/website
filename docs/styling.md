# Styling and the design package

The site's Tailwind setup, the `/brand/` kit, and the shared `@proudindian/design` package the tokens come from.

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
| `illustrations/outline-sprite.svg`, `illustrations/outline/manifest.json`, the `--doodle-outline-*` tokens | The margin doodles: `MarginSprite.astro` inlines the sprite once (`?raw`, only the symbols used), `MarginDoodles.astro` reads the aspect ratios, `margins.css` the line opacity and width (see [Margin doodles](motion.md#margin-doodles)) |

`global.css` imports these pieces separately rather than the package's `css/index.css`. That entry also carries the optional `.pi-brand` scope and the React-only `defaults.css`, which the site does not use.

**Favicons and the share card stay committed in `public/`.** They are `favicon.svg`, `favicon-16.png`, `favicon-32.png`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png` and `og.png`. Each is a byte-identical copy of a package file, which `check:design` enforces, and `design:sync` re-copies them. Committed copies keep `public/` complete for `astro build` run directly and for Cloudflare Pages, without a prebuild step. `public/site.webmanifest` is the site's own (description, `start_url`, absolute icon paths). The share card is rendered in the design repo (`bun run og`).

**What stays here, and why:**
- **Photos, cut-outs and scenes** (`src/assets/`, `src/components/scenes/`), the section markup and CSS, the progress ring, and the site-only base rules (`src/styles/base.css`, `images.css`). They belong to this site only.
- **The generic doodles** (`src/components/doodles/`) keep their own inline SVG. The package's `illustrations/*.svg` draw the same doodles, and its `manifest.json` maps each one to these components. But the package files were optimised with svgo: relative path data, stroke and fill set on the root `<svg>`, and the styling classes (`pi-ln`, `f2`, `ink`, `glow`, …) removed. The section CSS styles doodle internals through exactly those classes, for example `.pidx a.on .f2`, `.s-tr .gl-bird .pi-ln { stroke-width: 6 }` and `.s-don .matka .ink`. Inlining the package files, as components or at build time, would break those hooks. Edit a doodle's shape in the design repo first, then mirror it here.
- **The logo sprite** (`src/components/brand/LogoSprite.astro`, used by `Lockup.astro`). Its two `<symbol>`s are the package's `pi-lockup-compact-mono` and `pi-lockup-reversed` artwork, but the head dot is themable (`style="fill:var(--pi-accent,…)"`), and no package file has that.
