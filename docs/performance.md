# Performance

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
