/**
 * /gift-a-smile/ end to end against the mock API (scripts/qa/mock-gift-a-smile.ts): builds the site once per
 * Campaign state, serves each build, and checks the page in a browser. Prints one pass/fail row per check and exits 1
 * if any fails. It starts and stops the mock and the file servers itself.
 *   bun run qa:gift-a-smile
 *   MODES=open,closed bun run qa:gift-a-smile     only some builds (open, draft, none, missing, closed, handed_over)
 *   KEEP=1                                        keep the builds (the folder is printed) and reuse them next time
 *   OUT=/some/folder                              where the builds and the screenshots go
 */
import { existsSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, normalize } from "node:path";

import { chromium } from "playwright";
import type { Browser, Page } from "playwright";

const OUT = process.env.OUT ?? join(tmpdir(), "pi-gift-a-smile");
const MOCK = "http://127.0.0.1:8789";
const API = `${MOCK}/api/gift-a-smile`;
const ALL = ["open", "draft", "none", "missing", "closed", "handed_over"];
const MODES = process.env.MODES?.split(",") ?? ALL;
mkdirSync(join(OUT, "shots"), { recursive: true });

const results: [string, boolean | string][] = [];
const check = (name: string, ok: boolean | string) => results.push([name, ok]);
const mock = (path: string) =>
  fetch(`${MOCK}/mock/${path}`, { method: "POST" });

// ---------- the mock, the builds and a file server per build
const mockServer = Bun.spawn(["bun", "scripts/qa/mock-gift-a-smile.ts"], {
  stdout: "ignore",
  stderr: "inherit",
});
for (let i = 0; i < 50; i++) {
  if (
    await fetch(`${API}/feed`).then(
      (r) => r.ok,
      () => false
    )
  )
    break;
  await Bun.sleep(100);
}

async function build(mode: string) {
  const dir = join(OUT, `dist-${mode}`);
  if (process.env.KEEP && existsSync(join(dir, "gift-a-smile/index.html")))
    return dir;
  await mock(`campaign/${mode}`);
  const run = Bun.spawn(["bunx", "--bun", "astro", "build", "--outDir", dir], {
    env: { ...process.env, PUBLIC_GIFT_A_SMILE_API: API },
    stdout: "ignore",
    stderr: "pipe",
  });
  if ((await run.exited) !== 0) {
    console.error(await new Response(run.stderr).text());
    throw new Error(`the ${mode} build failed`);
  }
  return dir;
}

function serve(dir: string) {
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(req) {
      const path = normalize(decodeURIComponent(new URL(req.url).pathname));
      const file = Bun.file(
        join(dir, path.endsWith("/") ? `${path}index.html` : path)
      );
      return (await file.exists())
        ? new Response(file)
        : new Response("not found", { status: 404 });
    },
  });
  return `http://127.0.0.1:${server.port}/gift-a-smile/`;
}

const sites: Record<string, string> = {};
for (const mode of MODES) {
  console.log(`building: ${mode}`);
  sites[mode] = serve(await build(mode));
}

// ---------- the browser
async function open(
  browser: Browser,
  url: string,
  options: { phone?: boolean; reducedMotion?: boolean; clock?: boolean } = {}
) {
  const ctx = await browser.newContext({
    viewport: options.phone
      ? { width: 390, height: 844 }
      : { width: 1440, height: 900 },
    reducedMotion: options.reducedMotion ? "reduce" : "no-preference",
  });
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    // a failed status request is the mock doing its job, and the browser logs it
    if (m.type() === "error" && !m.text().includes("Failed to load resource"))
      errors.push(m.text());
  });
  // a fake clock, so the 30-second status rhythm can be stepped through
  if (options.clock) await page.clock.install();
  const response = await page.goto(url, { waitUntil: "networkidle" });
  return { ctx, page, errors, status: response?.status() };
}
const visible = (page: Page, selector: string) =>
  page.locator(selector).first().isVisible();
const shot = (page: Page, name: string) =>
  page.screenshot({ path: join(OUT, "shots", `${name}.png`) });
/** the next status request: 30 seconds on the page's clock, then its answer */
const nextStatus = async (page: Page) => {
  const answered = page.waitForResponse((r) => r.url().endsWith("/status"));
  await page.clock.runFor(30_500);
  await answered;
  await page.waitForTimeout(200);
};

const LINE =
  /^An? \d+-year-old from [^,]+, Bengaluru wishes for an? [a-z ]+\.$/;

async function story(browser: Browser, mode: string, expect: RegExp) {
  // the page follows the mock's status, so the mock is what the build saw
  await mock(`campaign/${mode}`);
  const { ctx, page, errors, status } = await open(browser, sites[mode]!);
  check(`${mode}: answers 200`, status === 200);
  check(
    `${mode}: the state line`,
    expect.test((await page.locator(".ga-stateline:visible").innerText()) ?? "")
  );
  check(`${mode}: no wishlist`, !(await visible(page, "#wishes")));
  check(
    `${mode}: offers the donation link`,
    await visible(page, '.ga-give a[href="/#donate"]')
  );
  check(`${mode}: how it works is there`, await visible(page, "#how"));
  check(`${mode}: no errors`, errors.length === 0 || errors.join(" | "));
  await shot(page, mode);
  return { ctx, page };
}

async function wishlist(browser: Browser) {
  await mock("campaign/open");
  // on the fake clock the flying notes would never land, so this run has motion off; `quiet` checks the motion
  const { ctx, page, errors, status } = await open(browser, sites.open!, {
    clock: true,
    reducedMotion: true,
  });
  const live = (await (await fetch(`${API}/status`)).json()) as {
    counts: { available: number; funded: number; total: number };
  };
  check("open: answers 200", status === 200);
  check(
    "open: the jar counts the available wishes",
    (await page.locator('[data-ga="count"]').innerText()) ===
      String(live.counts.available)
  );
  check(
    "open: the progress counter",
    (await page.locator('[data-ga="progress"]').innerText()).startsWith(
      `${live.counts.funded} of ${live.counts.total} `
    )
  );
  check(
    "open: granted wishes are listed under the jar",
    (await page.locator('[data-ga="granted"] li').count()) === 12
  );

  // pick a handful with the keyboard: focus stays on the button
  const main = page.locator('[data-key="draw-main"]');
  await main.focus();
  await page.keyboard.press("Enter");
  await page.clock.runFor(3000);
  const letters = page.locator(".ga-letter");
  check("open: a handful is three letters", (await letters.count()) === 3);
  check(
    "open: focus stays on the pick button",
    await page.evaluate(
      () =>
        (document.activeElement as HTMLElement | null)?.dataset.key ===
        "draw-main"
    )
  );
  const lines = await page.locator(".ga-letter-line").allInnerTexts();
  check(
    "open: each letter is age, neighbourhood and item only",
    lines.every((l) => LINE.test(l)) || lines.join(" | ")
  );
  const stamps = (await page.locator(".ga-letter .ga-stamp").allInnerTexts())
    .map((s) => Number(s.replace(/\D/g, "")))
    .reduce((a, b) => a + b, 0);
  check(
    "open: the total is the sum of the prices",
    Number(
      (await page.locator('[data-ga="total"]').innerText()).replace(/\D/g, "")
    ) === stamps
  );
  check(
    "open: the draw is announced",
    (await page.locator('[data-ga="say"]').innerText()).startsWith(
      "You pulled out 3 wishes"
    )
  );
  check(
    "open: the jar holds three fewer",
    (await page.locator('[data-ga="count"]').innerText()) ===
      String(live.counts.available - 3)
  );
  check(
    "open: the nudge asks for more",
    /2 more/.test(await page.locator('[data-ga="nudge"]').innerText())
  );
  await shot(page, "open-hand");

  // put one back: the focus goes to the hand's heading
  await page.locator("[data-back]").first().focus();
  await page.keyboard.press("Enter");
  check("open: put back leaves two", (await letters.count()) === 2);
  check(
    "open: after put back the focus is on the hand",
    await page.evaluate(
      () =>
        (document.activeElement as HTMLElement | null)?.dataset.ga === "hand-h"
    )
  );

  // someone else takes a wish in the hand, and pays for five more
  const mine = await page
    .locator(".ga-letter")
    .first()
    .getAttribute("data-wish");
  await mock(`hold/${mine}`);
  await mock("fund/5");
  await nextStatus(page);
  check(
    "open: a wish taken by someone else leaves the hand",
    (await letters.count()) === 1
  );
  check(
    "open: and the donor is told",
    /Someone else just took/.test(
      await page.locator('[data-ga="notice"]').innerText()
    )
  );
  check(
    "open: a wish granted elsewhere is announced",
    /Someone just granted a wish for an? /.test(
      await page.locator('[data-ga="ticker"]').innerText()
    )
  );
  check(
    "open: the progress counter moved",
    (await page.locator('[data-ga="progress"]').innerText()).startsWith(
      `${live.counts.funded + 5} of `
    )
  );

  // only one kind of gift
  await page
    .locator('[data-ga="chips"] button', { hasText: "Football" })
    .click();
  await page.locator('[data-key="draw-main"]').click();
  await page.clock.runFor(3000);
  const kinds = await page.locator(".ga-letter-line b").allInnerTexts();
  check(
    "open: the filter draws only that gift",
    kinds.slice(1).every((k) => k === "a football") || kinds.join(" | ")
  );

  // up to ten, no further
  await page.locator('[data-ga="chips"] button').first().click();
  for (let i = 0; i < 4 && (await letters.count()) < 10; i++) {
    await page.locator('[data-key="draw-main"]').click();
    await page.clock.runFor(3000);
  }
  check("open: ten at most", (await letters.count()) === 10);
  check(
    "open: a full hand says so and offers no more",
    (await visible(page, ".ga-full")) &&
      (await page.locator("[data-draw]:enabled").count()) === 0
  );

  // pi-dash stops answering: the jar stays, picking pauses, the donation link is offered
  await page.locator("[data-back]").first().click();
  await mock("down/1");
  await nextStatus(page);
  check(
    "unreachable: the note with the donation link",
    await visible(page, '[data-ga="paused"] a[href="/#donate"]')
  );
  check(
    "unreachable: picking is paused",
    (await page.locator("[data-draw]:enabled").count()) === 0
  );
  check("unreachable: the hand is kept", (await letters.count()) === 9);
  await shot(page, "unreachable");
  await mock("down/0");
  await nextStatus(page);
  check(
    "unreachable: picking resumes by itself",
    !(await visible(page, '[data-ga="paused"]')) &&
      (await page.locator("[data-draw]:enabled").count()) > 0
  );

  // the wishlist closes while the page is open
  await mock("campaign/closed");
  await nextStatus(page);
  check(
    "open: closing hides the wishlist and says every wish is covered",
    !(await visible(page, "#wishes")) &&
      (await visible(page, "#closed")) &&
      !(await visible(page, '[data-ga="basket"]'))
  );
  let asked = 0;
  page.on("request", (r) => {
    if (r.url().endsWith("/status")) asked++;
  });
  await page.clock.runFor(95_000);
  await page.waitForTimeout(200);
  check("closed: the status is no longer asked for", asked === 0);
  check("open: no errors", errors.length === 0 || errors.join(" | "));
  await ctx.close();
}

async function quiet(browser: Browser) {
  await mock("campaign/open");
  // reduced motion: the letters are simply there, nothing flies
  const calm = await open(browser, sites.open!, { reducedMotion: true });
  await calm.page.locator('[data-key="draw-main"]').click();
  check(
    "reduced motion: letters appear at once, and nothing flies",
    (await calm.page.locator(".ga-letter:not(.is-new)").count()) === 3 &&
      (await calm.page.locator(".ga-fly, .ga-spark").count()) === 0
  );
  await calm.ctx.close();

  // a phone: nothing wider than the screen, and the basket bar leads to the total
  const phone = await open(browser, sites.open!, { phone: true });
  await phone.page.locator('[data-key="draw-main"]').click();
  await phone.page.waitForTimeout(2600);
  check(
    "motion: the notes fly and every letter lands",
    (await phone.page.locator(".ga-letter:not(.is-new)").count()) === 3 &&
      (await phone.page.locator(".ga-fly").count()) === 0
  );
  check(
    "phone: no sideways scroll",
    await phone.page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth
    )
  );
  await phone.page.evaluate(() => scrollTo(0, 0));
  await phone.page.waitForTimeout(200);
  check(
    "phone: the basket bar shows",
    await visible(phone.page, '[data-ga="basket"]')
  );
  await shot(phone.page, "open-phone");
  check(
    "phone: no errors",
    phone.errors.length === 0 || phone.errors.join(" | ")
  );
  await phone.ctx.close();
}

const browser = await chromium.launch();
try {
  if (sites.none)
    await (await story(browser, "none", /isn’t open yet/)).ctx.close();
  if (sites.missing)
    await (await story(browser, "missing", /isn’t open yet/)).ctx.close();
  if (sites.draft)
    await (
      await story(browser, "draft", /opens on 4 January 2027/)
    ).ctx.close();
  if (sites.closed) {
    const { ctx, page } = await story(
      browser,
      "closed",
      /Every wish is covered/
    );
    check("closed: the covered section shows", await visible(page, "#closed"));
    await ctx.close();
  }
  if (sites.handed_over) {
    const { ctx, page } = await story(browser, "handed_over", /handed over/);
    check(
      "handed_over: the results, split by who paid",
      (await visible(page, "#results")) &&
        (await page.locator("#results .ga-split li").count()) === 4
    );
    await ctx.close();
  }
  if (sites.open) {
    await wishlist(browser);
    await quiet(browser);
  }
} finally {
  await browser.close();
  mockServer.kill();
}

let failed = 0;
for (const [name, ok] of results) {
  if (ok !== true) failed++;
  console.log(
    `${ok === true ? "pass" : "FAIL"}  ${name}${typeof ok === "string" ? `: ${ok}` : ""}`
  );
}
console.log(
  `${results.length - failed}/${results.length} passed; builds and screenshots in ${OUT}`
);
process.exit(failed ? 1 : 0);
