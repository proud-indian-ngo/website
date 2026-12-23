// The site's hooks for boat-kit's screen capturer: the drawing mode and what a settled page looks like. $SCENARIO
// default-exports the screens (README.md).
import type { Page } from "playwright";

// Lazy images load where the page stands, so a full-page shot has them all, then fonts and the page's own requests
// finish. Scrolling to the images instead can stall Playwright's Chromium (scripts/qa/doodles.ts).
async function settle(page: Page) {
  await page.evaluate(async () => {
    for (const img of document.images) img.loading = "eager";
    await Promise.all(
      [...document.images]
        .filter((img) => !img.complete)
        .map(
          (img) =>
            new Promise((done) => {
              img.addEventListener("load", done, { once: true });
              img.addEventListener("error", done, { once: true });
            })
        )
    );
    await document.fonts.ready;
  });
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(300);
}

// A busy sandbox can measure as a slow device, which swaps the header's frosted pills for solid ones
// (src/scripts/lite.ts). Storing the fast-device decision and loading again gives both sides the same drawing.
async function pinDrawMode(page: Page) {
  await page.evaluate(() => sessionStorage.setItem("pi-draw", "full"));
  return true;
}

const { captureScreens } = await import(
  `${process.env.BOAT_KIT}/playwright-screens.ts`
);
const screens = (await import(process.env.SCENARIO ?? "")).default;
await captureScreens(screens, {
  afterLoad: pinDrawMode,
  baseURL: "http://127.0.0.1:4321",
  settle,
});
