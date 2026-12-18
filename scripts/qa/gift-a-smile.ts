/**
 * /gift-a-smile/ end to end against the mock API (scripts/qa/mock-gift-a-smile.ts): builds the site once per
 * Campaign state, serves each build, and checks the page in a browser. Prints one pass/fail row per check and exits 1
 * if any fails. It starts and stops the mock and the file servers itself.
 *   bun run qa:gift-a-smile
 *   MODES=open,closed bun run qa:gift-a-smile     only some builds (open, nopay, draft, none, missing, closed,
 *                                                 handed_over; nopay is open without the Turnstile site key)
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
const ALL = [
  "open",
  "nopay",
  "draft",
  "none",
  "missing",
  "closed",
  "handed_over",
];
/** Cloudflare's test site key; the page loads the mock's stand-in for Turnstile anyway */
const TURNSTILE_KEY = "1x00000000000000000000AA";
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
  await mock(`campaign/${mode === "nopay" ? "open" : mode}`);
  const run = Bun.spawn(["bunx", "--bun", "astro", "build", "--outDir", dir], {
    env: {
      ...process.env,
      PUBLIC_GIFT_A_SMILE_API: API,
      PUBLIC_TURNSTILE_SITE_KEY: mode === "nopay" ? "" : TURNSTILE_KEY,
    },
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

// ---------- the checkout
interface MockLog {
  requests: {
    wishes: string[];
    donor: { name: string; email: string; phone: string };
    receipt: null | { pan: string; address: Record<string, string> };
    message: string | null;
    messages: Record<string, string>;
    signOff: { kind: string; text?: string };
    fundraiser: unknown;
    noticeVersion: string;
    turnstileToken: string;
    clientKey: string;
  }[];
  baskets: unknown[];
  calls: string[];
}
const mockLog = async () =>
  (await (await fetch(`${MOCK}/mock/log`)).json()) as MockLog;
const named = (page: Page, name: string) => page.locator(`[name="${name}"]`);
const rupees = async (page: Page, slot: string) =>
  Number(
    (await page.locator(`[data-ga="${slot}"]`).innerText()).replace(/\D/g, "")
  );
const dialog = (page: Page, what: "pay" | "close") =>
  page.locator(`#mock-razorpay [data-do="${what}"]`);

/** a donor with three wishes in the checkout and their details filled in */
async function atCheckout(
  browser: Browser,
  options: Parameters<typeof open>[2] = {}
) {
  await mock("campaign/open");
  const opened = await open(browser, sites.open!, {
    reducedMotion: true,
    ...options,
  });
  const { page } = opened;
  await page.locator('[data-key="draw-main"]').click();
  await page.locator('[data-ga="go"]').click();
  await named(page, "donor.name").fill("Asha Rao");
  await named(page, "donor.email").fill("asha@example.com");
  await named(page, "donor.phone").fill("098450 12345");
  await named(page, "noticeVersion").check();
  return opened;
}
const pay = (page: Page) => page.locator('[data-ga="pay"]').click();
const problem = (page: Page) => page.locator('[data-ga="problem"]').innerText();
const ending = (page: Page) => page.locator('[data-ga="ending"]').innerText();

async function checkout(browser: Browser) {
  // --- the form, a dismissed payment, then a paid one
  await mock("campaign/open");
  const first = await open(browser, sites.open!, { reducedMotion: true });
  let page = first.page;
  await page.locator('[data-key="draw-main"]').click();
  const go = page.locator('[data-ga="go"]');
  check(
    "checkout: the button counts the cards",
    /^Sign 3 cards · ₹[\d,]+$/.test(await go.innerText())
  );
  const total = await rupees(page, "total");
  await go.click();
  check(
    "checkout: the jar gives way to the form, and focus moves to its heading",
    (await visible(page, '[data-ga="form"]')) &&
      !(await visible(page, '[data-ga="pack"]')) &&
      !(await visible(page, '[data-ga="basket"]')) &&
      (await page.evaluate(
        () =>
          (document.activeElement as HTMLElement | null)?.dataset.ga ===
          "checkout-h"
      ))
  );
  check(
    "checkout: the basket lists three wishes by age, neighbourhood and item",
    (await page.locator("[data-line]").count()) === 3 &&
      (await page.locator(".ga-line-text").allInnerTexts()).every((l) =>
        /^[A-Z][a-z ]+\s+An? \d+-year-old from [^,]+, Bengaluru$/.test(l)
      )
  );
  await pay(page);
  check(
    "checkout: empty details are named field by field, and nothing is sent",
    (await page.locator(".ga-err:visible").count()) === 4 &&
      (await named(page, "donor.name").getAttribute("aria-invalid")) ===
        "true" &&
      (await page.evaluate(
        () => (document.activeElement as HTMLInputElement | null)?.name
      )) === "donor.name" &&
      (await mockLog()).requests.length === 0
  );
  await named(page, "donor.name").fill("Asha Rao");
  await named(page, "donor.email").fill("asha@example.com");
  await named(page, "donor.phone").fill("+91 98450 12345");
  await named(page, "noticeVersion").check();
  check(
    "checkout: an error clears as the field is corrected",
    (await page.locator(".ga-err:visible").count()) === 0
  );
  check(
    "checkout: the card is signed with the first name",
    (await page.locator('[data-ga="card-from"]').innerText()) === "Asha"
  );
  await named(page, "message").fill("Play well and have fun.");
  check(
    "checkout: the card shows the message and counts what is left",
    (await page.locator('[data-ga="card-msg"]').innerText()) ===
      "Play well and have fun." &&
      (await page.locator('[data-ga="left"]').innerText()).startsWith("177 ")
  );
  await page.locator('[name="signOff.kind"][value="custom"]').check();
  await named(page, "signOff.text").fill("The Rao family");
  const lineId = await page
    .locator("[data-line]")
    .nth(1)
    .getAttribute("data-line");
  await page.locator(`[data-own="${lineId}"]`).click();
  await page.locator(`[data-own-text="${lineId}"]`).fill("Happy birthday too!");
  check(
    "checkout: PAN and address stay hidden until the 80G tick",
    !(await named(page, "receipt.pan").isVisible())
  );
  await named(page, "wants80g").check();
  await named(page, "receipt.pan").fill("abcde1234");
  await pay(page);
  check(
    "checkout: the 80G tick asks for PAN and address",
    (await page.locator(".ga-err:visible").count()) === 5
  );
  await named(page, "receipt.pan").fill("abcde1234f");
  await named(page, "receipt.address.line1").fill("12 Example Street");
  await named(page, "receipt.address.city").fill("Bengaluru");
  await named(page, "receipt.address.state").fill("Karnataka");
  await named(page, "receipt.address.pincode").fill("560103");
  await shot(page, "checkout");
  await pay(page);
  await dialog(page, "close").waitFor();
  const frame = page.locator("#mock-razorpay");
  check(
    "pay: Checkout opens for the returned order, key and amount",
    (await frame.getAttribute("data-order")) === "order_mock1" &&
      (await frame.getAttribute("data-key")) === "rzp_test_mock" &&
      Number(await frame.getAttribute("data-amount")) === total * 100 &&
      (await frame.getAttribute("data-timeout")) === "480" &&
      (await frame.getAttribute("data-contact")) === "+919845012345"
  );
  let log = await mockLog();
  const sent = log.requests[0]!;
  check(
    "pay: the basket carries everything pi-dash needs",
    (sent.wishes.length === 3 &&
      sent.donor.phone === "+919845012345" &&
      sent.message === "Play well and have fun." &&
      sent.messages[lineId!] === "Happy birthday too!" &&
      Object.keys(sent.messages).length === 1 &&
      sent.signOff.kind === "custom" &&
      sent.signOff.text === "The Rao family" &&
      sent.receipt?.pan === "ABCDE1234F" &&
      sent.receipt.address.pincode === "560103" &&
      sent.fundraiser === null &&
      /^\d{4}-\d\d-\d\d$/.test(sent.noticeVersion) &&
      sent.turnstileToken.startsWith("mock-token") &&
      /^[\da-f]{8}-[\da-f-]{27}$/.test(sent.clientKey)) ||
      JSON.stringify(sent)
  );
  await dialog(page, "close").click();
  await page.waitForFunction(
    () => !document.querySelector<HTMLElement>('[data-ga="problem"]')?.hidden
  );
  log = await mockLog();
  check(
    "pay: closing Checkout releases the basket and keeps the wishes",
    /closed before we saw a payment/.test(await problem(page)) &&
      /check your email before you pay again/.test(await problem(page)) &&
      !/nothing (has been|was) charged/i.test(await problem(page)) &&
      log.calls.join() === "release b1mock" &&
      (await page.locator("[data-line]").count()) === 3
  );
  await pay(page);
  await dialog(page, "pay").waitFor();
  check(
    "pay: trying again makes a new order, never the old one",
    (await frame.getAttribute("data-order")) === "order_mock2"
  );
  await dialog(page, "pay").click();
  await page.locator('[data-ga="thanks"].is-in').waitFor();
  log = await mockLog();
  check(
    "paid: the basket is confirmed, not released",
    log.calls.join() === "release b1mock,confirm b2mock"
  );
  check(
    "paid: three envelopes in the bag and the thank-you",
    (await page.locator(".ga-envwrap").count()) === 3 &&
      (await page.locator('[data-ga="bag-n"]').innerText()) === "3" &&
      /Thank you\. 3 wishes are on the way\./.test(await ending(page)) &&
      /80G receipt/.test(await ending(page))
  );
  const labels = await page.locator(".ga-envlabel").allTextContents();
  check(
    "paid: an envelope is addressed by age, neighbourhood and item only",
    labels.every((l) =>
      /^An? \d+-year-old[A-Za-z ]+, Bengaluru[A-Za-z ]+$/.test(l)
    ) || labels.join(" | ")
  );
  await page.locator('[data-ga="again"]').click();
  check(
    "paid: back at the jar with an empty hand",
    (await visible(page, '[data-ga="pack"]')) &&
      (await page.locator(".ga-letter").count()) === 0 &&
      !(await visible(page, '[data-ga="ending"]'))
  );
  check(
    "checkout: no errors",
    first.errors.length === 0 || first.errors.join(" | ")
  );
  await first.ctx.close();

  // --- with motion: the envelopes are sealed and dropped one by one
  const moving = await atCheckout(browser, { reducedMotion: false });
  await pay(moving.page);
  await dialog(moving.page, "pay").click();
  await moving.page.waitForTimeout(1700);
  await shot(moving.page, "ending-sealing");
  await moving.page.locator('[data-ga="thanks"].is-in').waitFor();
  check(
    "motion: every envelope lands in the bag",
    (await moving.page.locator('[data-ga="bag-n"]').innerText()) === "3"
  );
  await shot(moving.page, "ending");
  await moving.ctx.close();

  // --- someone else takes one wish at Pay; the payment then lands a moment late for another
  const lost = await atCheckout(browser);
  page = lost.page;
  const before = await rupees(page, "co-total");
  await mock("baskets/lost");
  await mock("confirm/partly");
  await pay(page);
  await page.locator("[data-line]").nth(2).waitFor({ state: "detached" });
  const after = await rupees(page, "co-total");
  check(
    "lost: the wish is named, the total drops, and nothing opened",
    /^Someone else just took the wish for an? [a-z ]+ for an? \d+-year-old from [^.]+\. Your total is now ₹/.test(
      await problem(page)
    ) &&
      after < before &&
      (await page.locator("[data-line]").count()) === 2 &&
      (await page.locator("#mock-razorpay").count()) === 0
  );
  await shot(page, "checkout-lost");
  await pay(page);
  await dialog(page, "pay").click();
  await page.locator('[data-ga="thanks"].is-in').waitFor();
  check(
    "partly refunded: one envelope, and the refund is said with its amount",
    (await page.locator(".ga-envwrap").count()) === 1 &&
      /Someone else got to the wish for .+ We’ve refunded ₹\d+/.test(
        await ending(page)
      ) &&
      /Thank you\. 1 wish is on the way\./.test(await ending(page))
  );
  await shot(page, "ending-partly");
  await lost.ctx.close();

  // --- every wish taken at Pay
  const all = await atCheckout(browser);
  page = all.page;
  await mock("baskets/lostall");
  await pay(page);
  await page.locator('[data-ga="pack"]').waitFor();
  check(
    "lost: when every wish is gone the donor is back at the jar and told",
    /took every wish you were holding/.test(
      await page.locator('[data-ga="notice"]').innerText()
    ) && (await page.locator(".ga-letter").count()) === 0
  );
  await all.ctx.close();

  // --- a full refund
  const refund = await atCheckout(browser);
  page = refund.page;
  const paid = await rupees(page, "co-total");
  await mock("confirm/refunded");
  await pay(page);
  await dialog(page, "pay").click();
  await page.locator('[data-ga="ending"] .ga-notice').waitFor();
  check(
    "refunded: the full amount is said, and there is no envelope",
    (await ending(page)).includes(
      `refunded the full ₹${paid.toLocaleString("en-IN")}`
    ) && (await page.locator(".ga-envwrap").count()) === 0
  );
  await refund.ctx.close();

  // --- what pi-dash can refuse
  const refused = await atCheckout(browser);
  page = refused.page;
  await mock("baskets/invalid");
  await pay(page);
  await page.locator("#ga-f-donor-email-err:visible").waitFor();
  check(
    "refused: a field pi-dash rejects is marked",
    /need another look/.test(await problem(page)) &&
      (await named(page, "donor.email").getAttribute("aria-invalid")) === "true"
  );
  for (const [switched, says] of [
    ["busy", "Too many tries"],
    ["down", "Payments aren’t working right now"],
    ["error", "start the payment"],
  ] as const) {
    await mock(`baskets/${switched}`);
    await pay(page);
    await page.waitForFunction(
      (text) =>
        document
          .querySelector('[data-ga="problem"]')
          ?.textContent?.includes(text),
      says
    );
    check(`refused: ${switched}`, (await problem(page)).includes(says));
  }
  await mock("baskets/closed");
  await pay(page);
  await page.locator("#closed").waitFor();
  check(
    "refused: the wishlist closed at Pay",
    !(await visible(page, "#wishes")) &&
      /closed a moment ago/.test(
        await page.locator('[data-ga="closed-note"]').innerText()
      )
  );
  check(
    "refused: Checkout never opened and nothing was held",
    (await page.locator("#mock-razorpay").count()) === 0 &&
      (await mockLog()).calls.length === 0
  );
  check(
    "refused: no errors",
    refused.errors.length === 0 || refused.errors.join(" | ")
  );
  await refused.ctx.close();

  // --- on the page's clock: a Checkout left open, a slow confirmation, and one that never comes
  const step = async (target: Page, ms: number, times = 1) => {
    for (let i = 0; i < times; i++) {
      await target.clock.runFor(ms);
      await target.waitForTimeout(120);
    }
  };
  const slow = await atCheckout(browser, { clock: true });
  page = slow.page;
  await pay(page);
  await step(page, 100, 3);
  await dialog(page, "close").waitFor();
  await step(page, 479_000);
  check(
    "timeout: the page never ends Checkout itself",
    await dialog(page, "close").isVisible()
  );
  // Razorpay closes it at eight minutes; the page then asks pi-dash before it releases anything
  await step(page, 1200);
  check(
    "timeout: the page looks for a payment first",
    /Checking whether a payment was made/.test(
      await page.locator('[data-ga="busy"]').innerText()
    ) && (await mockLog()).calls.length === 0
  );
  await step(page, 1600, 3);
  check(
    "timeout: the basket is released and the donor told, without a promise that nothing was charged",
    (await page.locator("#mock-razorpay").count()) === 0 &&
      /ran out of time before we saw a payment/.test(await problem(page)) &&
      !/nothing (has been|was) charged/i.test(await problem(page)) &&
      (await mockLog()).calls.join() === "release b1mock"
  );
  await mock("confirm/pending");
  await pay(page);
  await step(page, 100, 3);
  await dialog(page, "pay").click();
  await step(page, 2600, 3);
  check(
    "pending: the page asks again until pi-dash has confirmed",
    /Thank you\. 3 wishes/.test(await ending(page)) &&
      (await mockLog()).calls.filter((c) => c === "confirm b2mock").length === 3
  );
  await slow.ctx.close();

  const silent = await atCheckout(browser, { clock: true });
  page = silent.page;
  await mock("confirm/error");
  await pay(page);
  await step(page, 100, 3);
  await dialog(page, "pay").click();
  await step(page, 2600, 9);
  const said = await ending(page);
  check(
    "unconfirmed: the donor is told not to pay again, with the payment id",
    (/Please don’t pay again/.test(said) &&
      said.includes("pay_mock1") &&
      /@proudindian\.ngo/.test(said) &&
      !(await visible(page, '[data-ga="form"]'))) ||
      said
  );
  check(
    "unconfirmed: a paid basket is never released",
    !(await mockLog()).calls.some((c) => c.startsWith("release"))
  );
  await silent.ctx.close();

  // --- a UPI approval the page never heard of: the donor closes Checkout, and pi-dash already has the payment
  const kept = (target: Page) =>
    target.evaluate(() => sessionStorage.getItem("ga-basket"));
  const upi = await atCheckout(browser);
  page = upi.page;
  await pay(page);
  await dialog(page, "close").waitFor();
  await mock("settle/paid");
  await dialog(page, "close").click();
  await page.locator('[data-ga="thanks"].is-in').waitFor();
  check(
    "closed after paying: the donor gets the ending, and nothing is released",
    /Thank you\. 3 wishes are on the way\./.test(await ending(page)) &&
      (await mockLog()).calls.length === 0 &&
      (await kept(page)) === null
  );
  await upi.ctx.close();

  // --- pi-dash turns the proof down, and has the payment all the same
  const refusedProof = await atCheckout(browser);
  page = refusedProof.page;
  await mock("confirm/refused");
  await pay(page);
  await dialog(page, "pay").click();
  await page.locator('[data-ga="thanks"].is-in').waitFor();
  check(
    "refused proof: what pi-dash holds for the basket decides",
    /Thank you\. 3 wishes are on the way\./.test(await ending(page)) &&
      !(await mockLog()).calls.some((c) => c.startsWith("release"))
  );
  await refusedProof.ctx.close();

  // --- a reload in the middle of a payment
  const reload = await atCheckout(browser);
  page = reload.page;
  const asked: string[] = [];
  page.on("dialog", (d) => {
    asked.push(d.type());
    void d.accept();
  });
  await pay(page);
  await dialog(page, "close").waitFor();
  check(
    "reload: the basket's id is kept for the tab",
    (await kept(page)) === "b1mock"
  );
  await mock("settle/paid");
  await page.reload({ waitUntil: "networkidle" });
  await page.locator('[data-ga="thanks"].is-in').waitFor();
  check(
    "reload: the browser asks before leaving a payment",
    asked.join() === "beforeunload" || asked.join()
  );
  check(
    "reload: a paid basket shows its ending, and leaving released nothing",
    /Thank you\. 3 wishes are on the way\./.test(await ending(page)) &&
      (await page.locator(".ga-envwrap").count()) === 3 &&
      (await mockLog()).calls.length === 0 &&
      (await kept(page)) === null
  );
  check(
    "reload: no errors",
    reload.errors.length === 0 || reload.errors.join(" | ")
  );
  await reload.ctx.close();

  const left = await atCheckout(browser, { clock: true });
  page = left.page;
  page.on("dialog", (d) => void d.accept());
  await pay(page);
  await step(page, 100, 3);
  await dialog(page, "close").waitFor();
  await page.reload({ waitUntil: "networkidle" });
  check(
    "reload: an unpaid basket is asked about again, not released",
    (await kept(page)) === "b1mock" &&
      !(await visible(page, '[data-ga="ending"]')) &&
      (await mockLog()).calls.length === 0
  );
  await mock("settle/expired");
  await nextStatus(page);
  check(
    "reload: an expired basket is forgotten quietly",
    (await kept(page)) === null && !(await visible(page, '[data-ga="ending"]'))
  );
  await left.ctx.close();

  // --- a status from before the release still lists the donor's own wishes as held
  const lag = await atCheckout(browser);
  page = lag.page;
  await mock("stale/1");
  await pay(page);
  await dialog(page, "close").click();
  await page.waitForFunction(
    () => !document.querySelector<HTMLElement>('[data-ga="problem"]')?.hidden
  );
  await page.waitForTimeout(400);
  check(
    "stale status: the donor's own released wishes are not reported as taken",
    ((await page.locator("[data-line]").count()) === 3 &&
      /closed before we saw a payment/.test(await problem(page))) ||
      (await problem(page))
  );
  await mock("stale/0");
  await lag.ctx.close();

  // --- the wishlist closes while this donor is paying
  const closing = await atCheckout(browser, { clock: true });
  page = closing.page;
  await pay(page);
  await step(page, 100, 3);
  await dialog(page, "pay").waitFor();
  await mock("close");
  await nextStatus(page);
  const view = () =>
    page.evaluate(
      () =>
        document.querySelector<HTMLElement>("[data-ga-view]")?.dataset.gaView
    );
  check("closing mid-payment: the form stays", (await view()) === "open");
  await dialog(page, "pay").click();
  await step(page, 100, 3);
  await nextStatus(page);
  check(
    "closing mid-payment: the ending is shown and stays",
    (await view()) === "open" &&
      (await visible(page, '[data-ga="ending"]')) &&
      /Thank you\. 3 wishes/.test(await ending(page))
  );
  await page.locator('[data-ga="again"]').click();
  await page.waitForResponse((r) => r.url().endsWith("/status"));
  await page.waitForTimeout(200);
  check(
    "closing mid-payment: the wishlist closes once the donor moves on",
    (await view()) === "closed" && (await visible(page, "#closed"))
  );
  await closing.ctx.close();

  // --- the answer to POST /baskets is lost: the same Basket is asked for again, not a second one
  const dropped = await atCheckout(browser);
  page = dropped.page;
  await mock("baskets/dropped");
  await pay(page);
  await dialog(page, "pay").waitFor();
  log = await mockLog();
  check(
    "lost answer: the request is repeated with the same key, and one basket is held",
    log.requests.length === 2 &&
      log.requests[0]!.clientKey === log.requests[1]!.clientKey &&
      log.baskets.length === 1 &&
      (await page.locator("#mock-razorpay").getAttribute("data-order")) ===
        "order_mock1"
  );
  await dropped.ctx.close();

  // --- Turnstile's script fails when the form opens: Pay loads it again instead of giving up
  await mock("campaign/open");
  const late = await open(browser, sites.open!, { reducedMotion: true });
  page = late.page;
  await page.route("**/stand-in/turnstile.js", (route) => route.abort());
  await page.locator('[data-key="draw-main"]').click();
  await page.locator('[data-ga="go"]').click();
  await named(page, "donor.name").fill("Asha Rao");
  await named(page, "donor.email").fill("asha@example.com");
  await named(page, "donor.phone").fill("98450 12345");
  await named(page, "noticeVersion").check();
  await page.waitForTimeout(300);
  await page.unroute("**/stand-in/turnstile.js");
  await pay(page);
  await dialog(page, "pay")
    .waitFor({ timeout: 5000 })
    .catch(() => undefined);
  check(
    "late Turnstile: Pay waits for the check and opens the payment",
    await dialog(page, "pay").isVisible()
  );
  check(
    "checkout: the privacy policy opens in a new tab, and the form is kept out of recordings",
    (await page
      .locator('[data-ga="form"] a[href^="/privacy/"]')
      .getAttribute("target")) === "_blank" &&
      (await page.locator('[data-ga="form"].ph-no-capture').count()) === 1 &&
      !(await visible(page, '[data-ga="in-app"]'))
  );
  await late.ctx.close();

  // --- an app's built-in browser: a note beside Pay, and Pay still works
  const inAppCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
    userAgent:
      "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 350.0.0.0.0",
  });
  page = await inAppCtx.newPage();
  await page.goto(sites.open!, { waitUntil: "networkidle" });
  await page.locator('[data-key="draw-main"]').click();
  await page.locator('[data-ga="go"]').click();
  check(
    "in-app browser: the donor is told to open the page in their browser, and Pay stays",
    /open this page in Chrome or Safari/.test(
      await page.locator('[data-ga="in-app"]').innerText()
    ) && (await page.locator('[data-ga="pay"]').isEnabled())
  );
  await page.locator('[data-ga="in-app"]').scrollIntoViewIfNeeded();
  await shot(page, "checkout-in-app");
  await inAppCtx.close();

  // --- a phone
  const phone = await atCheckout(browser, { phone: true });
  check(
    "checkout on a phone: no sideways scroll",
    await phone.page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth
    )
  );
  await phone.page.locator('[data-ga="checkout"]').screenshot({
    path: join(OUT, "shots", "checkout-phone.png"),
  });
  await pay(phone.page);
  await dialog(phone.page, "pay").click();
  await phone.page.locator('[data-ga="thanks"].is-in').waitFor();
  await shot(phone.page, "ending-phone");
  await phone.ctx.close();
}

async function nopay(browser: Browser) {
  await mock("campaign/open");
  const { ctx, page, errors } = await open(browser, sites.nopay!, {
    reducedMotion: true,
  });
  await page.locator('[data-key="draw-main"]').click();
  check(
    "no Turnstile key: the wishlist stops at the basket",
    (await visible(page, '[data-ga="next"]')) &&
      (await page.locator('[data-ga="go"], [data-ga="form"]').count()) === 0 &&
      /opens here soon/.test(await page.locator('[data-ga="next"]').innerText())
  );
  check(
    "no Turnstile key: no errors",
    errors.length === 0 || errors.join(" | ")
  );
  await ctx.close();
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
    await checkout(browser);
  }
  if (sites.nopay) await nopay(browser);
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
