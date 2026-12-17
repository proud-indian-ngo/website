/**
 * Margin doodle overlap check (src/components/margins/, src/styles/sections/margins.css). At every width, no visible
 * margin doodle's box may touch:
 *   - text, images, buttons, links, stickers, polaroids, posters, cards or any other SVG in the page (the existing
 *     doodles and the volunteer plane's flight path included), in every section, the closing section and the footer;
 *   - the programme rail's column (the rail forced visible, plus its widest label) in the sections it shows over;
 *   - the fixed header's pills over the hero;
 *   - the viewport edge (8px).
 * It also counts doodles and "aligned" pairs (two on the same side of a section within 30px of the same x).
 *
 *   bun run build && bun run qa:doodles               # serves dist/ itself on a free port
 *   SITE=http://127.0.0.1:4321/ bun run qa:doodles   # or check a running server
 *   WIDTHS=1440,2560 bun run qa:doodles
 *   JOBS=1 bun run qa:doodles                         # widths checked at once (default 4)
 *   LIMIT=600 bun run qa:doodles                      # seconds before a stalled run gives up and says where (default 240)
 *   STEP=120 bun run qa:doodles                       # seconds one page may spend on one step before the same (default 60)
 *   PAGES=volunteer/ bun run qa:doodles               # pages, relative to SITE (default: the home page, the volunteer guide, /csr/, /kalakriti/ and the programme pages)
 *
 * Exits non-zero on any overlap.
 */
import { existsSync } from "node:fs";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";

import { type Browser, type CDPSession, chromium } from "playwright";

import { serve } from "./perf/serve.ts";

const WIDTHS = (
  process.env.WIDTHS ??
  "390,768,1100,1280,1440,1600,1800,1920,2048,2124,2304,2560"
)
  .split(",")
  .map(Number);
let server: Server | null = null;
let SITE = process.env.SITE;
if (!SITE) {
  if (!existsSync("dist/index.html")) {
    console.error(
      "qa:doodles: no dist/ (run `bun run build` first) and no SITE"
    );
    process.exit(1);
  }
  server = await serve("dist", 0);
  SITE = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
}

const JOBS = Number(process.env.JOBS ?? 4);
const PAGES = (
  process.env.PAGES ??
  ",volunteer/,csr/,kalakriti/,education/,nutrition/,community/"
).split(",");

interface Check {
  n: number;
  obs: number;
  out: string[];
  aligned: number;
}

/** what each unfinished step is doing, so a run that stalls can say where */
/** what each unfinished page is doing and since when, so a run that stalls can say where */
const running = new Map<string, { step: string; since: number }>();
/** a DevTools session per open page, to ask a stalled page what its script is doing */
const sessions = new Map<string, CDPSession>();
const LIMIT_MS = Number(process.env.LIMIT ?? 240) * 1000;
/** one step of one page (loading, walking, measuring) taking longer than this is a stall, however slow the machine */
const STEP_MS = Number(process.env.STEP ?? 60) * 1000;
const started = Date.now();

/** settles within `ms`: a renderer that is stuck never answers, and the report must still go out */
const within = <T>(ms: number, work: Promise<T>, fallback: T) =>
  Promise.race([
    work.catch(() => fallback),
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);

/** pauses the page's script and returns where it is, top frames first */
async function stack(cdp: CDPSession): Promise<string> {
  const paused = new Promise<string>((resolve) =>
    cdp.once("Debugger.paused", (event) =>
      resolve(
        event.callFrames
          .slice(0, 8)
          .map(
            (f) =>
              `    at ${f.functionName || "(anonymous)"} (${f.url.replace(/^https?:\/\/[^/]+/, "")}:${f.location.lineNumber + 1}:${(f.location.columnNumber ?? 0) + 1})`
          )
          .join("\n") || "    (no script frames)"
      )
    )
  );
  // Debugger.enable is answered on the renderer's main thread: no answer means that thread is stuck outside script
  const enabled = await within(
    3000,
    cdp.send("Debugger.enable").then(() => true),
    false
  );
  if (!enabled)
    return "    (no answer from the page's main thread: it is stuck outside script, in layout, paint or a wait)";
  void cdp.send("Debugger.pause").catch(() => undefined);
  return within(3000, paused, "    (no script running)");
}

/** CPU seconds each Chromium process used over two seconds: a stuck renderer near 2s is spinning, near 0 is waiting */
async function cpu(browser: Browser): Promise<string> {
  const session = await within(
    3000,
    browser.newBrowserCDPSession(),
    null as CDPSession | null
  );
  if (!session) return "  (no browser session)";
  type Info = { processInfo: { type: string; id: number; cpuTime: number }[] };
  const sample = () =>
    within(
      3000,
      session.send("SystemInfo.getProcessInfo") as Promise<Info>,
      null as Info | null
    );
  const a = await sample();
  await new Promise((resolve) => setTimeout(resolve, 2000));
  const b = await sample();
  if (!a || !b) return "  (no process info)";
  return b.processInfo
    .map((p) => {
      const before = a.processInfo.find((q) => q.id === p.id)?.cpuTime ?? 0;
      return `  ${p.type} ${p.id}: ${(p.cpuTime - before).toFixed(2)}s of CPU in 2s`;
    })
    .join("\n");
}

let reporting = false;
async function report(why: string, browser: Browser | null) {
  if (reporting) return;
  reporting = true;
  const now = Date.now();
  console.error(
    `qa:doodles FAIL: ${why}. Still running: ${[...running].map(([what, r]) => `${what} (${r.step} for ${Math.round((now - r.since) / 1000)}s)`).join(", ")}`
  );
  for (const [what] of running) {
    const cdp = sessions.get(what);
    if (cdp) console.error(`  ${what}, its script:\n${await stack(cdp)}`);
  }
  if (browser) console.error(`Chromium processes:\n${await cpu(browser)}`);
  process.exit(1);
}

let watched: Browser | null = null;
const watchdog = setInterval(() => {
  const now = Date.now();
  const stuck = [...running].find(([, r]) => now - r.since > STEP_MS);
  if (stuck)
    void report(
      `${stuck[0]} spent over ${STEP_MS / 1000}s on one step`,
      watched
    );
  else if (now - started > LIMIT_MS)
    void report(`not finished after ${LIMIT_MS / 1000}s`, watched);
}, 1000);

async function check(
  browser: Browser,
  path: string,
  w: number
): Promise<Check> {
  const name = `/${path} at ${w}`;
  const at = (step: string) => running.set(name, { step, since: Date.now() });
  at("opening a page");
  const page = await browser.newPage({
    viewport: { width: w, height: 1000 },
    reducedMotion: "reduce",
  });
  sessions.set(name, await page.context().newCDPSession(page));
  // with sound off: the walk's first scroll otherwise makes the page's AudioContext, and on a Linux runner with no
  // sound card that sometimes left the page's main thread waiting on Chrome's audio service until the job timed out
  await page.addInitScript(() => localStorage.setItem("pi-sound-off", "1"));
  at("loading");
  await page.goto(new URL(path, SITE!).href, { waitUntil: "networkidle" });
  at("walking the page");
  // walk the page so every lazy image has its size. The pauses are timed here, not by the page's own timers, which
  // Chrome may throttle in the pages that run beside this one (a run once stalled here until the job timed out), and
  // the walk is bounded by the height the page had when it started
  const height = await page.evaluate(() => document.body.scrollHeight);
  for (let y = 0; y < height; y += 600) {
    await page.evaluate((to) => scrollTo(0, to), y);
    await page.waitForTimeout(20);
  }
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForTimeout(300);
  if (process.env.SABOTAGE)
    await page.addStyleTag({
      content: ".mg.vol .mg-d.mg-l{left:calc(50% - 300px)!important}",
    });
  at("measuring");
  const r = await page.evaluate(() => {
    const sy = scrollY;
    const sx = scrollX;
    type Box = { x: number; y: number; w: number; h: number };
    const box = (q: DOMRect): Box => ({
      x: q.left + sx,
      y: q.top + sy,
      w: q.width,
      h: q.height,
    });
    const vis = (el: Element) => {
      const cs = getComputedStyle(el);
      return (
        cs.display !== "none" && cs.visibility !== "hidden" && +cs.opacity !== 0
      );
    };
    const doodles = [...document.querySelectorAll(".mg-d")]
      .filter(
        (e) => e.getClientRects().length && e.getBoundingClientRect().width > 0
      )
      .map((e) => ({
        id: `${e.closest(".mg")!.classList[1]}:${e.querySelector("use")!.getAttribute("href")}`,
        ...box(e.getBoundingClientRect()),
      }));
    const obs: (Box & { k: string })[] = [];
    const skip = (el: Element) =>
      el.closest(
        ".mg, .site-hd, .pidx, script, style, .mg-sprite, [data-sbar], #menu, dialog, .cDrawer, .cScrim, .skip"
      );
    // text, line by line
    const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n; (n = tw.nextNode());) {
      if (
        !n.textContent!.trim() ||
        skip(n.parentElement!) ||
        !vis(n.parentElement!)
      )
        continue;
      const rg = document.createRange();
      rg.selectNodeContents(n);
      for (const q of rg.getClientRects())
        if (q.width)
          obs.push({
            k: `text:${n.textContent!.trim().slice(0, 20)}`,
            ...box(q),
          });
    }
    const parts = [
      "img",
      "picture",
      "video",
      "button",
      "a",
      "input",
      ".sticker",
      ".pi-sticker",
      ".polaroid",
      ".pi-polaroid",
      ".pi-doodle",
      ".fly path",
      ".fly g",
      ".poster",
      ".bcard",
      ".gl-card",
      "[class*='ph p']",
      "svg:not(.mg-d):not(.fly):not(.mg-sprite)",
      ".ft-margin.dk .ft-dd",
    ];
    const sel = parts
      .flatMap((x) => [`main ${x}`, `footer.ft-foot ${x}`])
      .join(", ");
    for (const el of document.querySelectorAll(sel)) {
      if (skip(el) || !vis(el)) continue;
      const q = el.getBoundingClientRect();
      if (!q.width || !q.height) continue;
      obs.push({
        k: `${el.tagName.toLowerCase()}.${(el.getAttribute("class") || "").split(" ")[0]}`,
        ...box(q),
      });
    }
    // the programme rail column: the rail (forced visible) plus the widest label it can show beside it (pages without
    // the rail, like the volunteer guide, have no such column)
    const rail = document.querySelector(".pidx");
    let railLeft = innerWidth;
    if (rail) {
      const wasShown = rail.classList.contains("show");
      rail.classList.add("show");
      railLeft = rail.getBoundingClientRect().left;
      for (const lb of rail.querySelectorAll<HTMLElement>(".lb")) {
        const o = lb.style.display;
        lb.style.display = "block";
        railLeft = Math.min(railLeft, lb.getBoundingClientRect().left);
        lb.style.display = o;
      }
      if (!wasShown) rail.classList.remove("show");
    }
    const rq = { left: railLeft - 8, right: innerWidth };
    // the fixed header's pills over the hero (page top)
    const hdr = [
      ...document.querySelectorAll(
        ".site-hd a, .site-hd button, .site-hd nav, .site-hd > *, .site-hd > * > *"
      ),
    ]
      .map((e) => e.getBoundingClientRect())
      .filter((q) => q.width && q.height && q.width < innerWidth * 0.8)
      .map((q) => ({
        k: "header",
        x: q.left,
        y: q.top,
        w: q.width,
        h: q.height,
      }));
    const hit = (a: Box, c: Box) =>
      a.x < c.x + c.w && c.x < a.x + a.w && a.y < c.y + c.h && c.y < a.y + a.h;
    const out: string[] = [];
    for (const dd of doodles) {
      for (const o of obs) if (hit(dd, o)) out.push(`${dd.id} x ${o.k}`);
      // the rail is fixed: any vertical position, so test the column against doodles where the rail can show
      if (
        /^(prog|teach|feed|connect|kala):/.test(dd.id) &&
        dd.x < rq.right + sx &&
        rq.left + sx < dd.x + dd.w
      )
        out.push(`${dd.id} x rail(column)`);
      if (dd.id.startsWith("hero:"))
        for (const o of hdr)
          if (hit(dd, o)) out.push(`${dd.id} x header pills`);
      if (dd.x < 8 || dd.x + dd.w > document.documentElement.clientWidth - 8)
        out.push(`${dd.id} x viewport-edge`);
    }
    // straight-line stat: pairs on the same side of a section within 30px of the same x
    let aligned = 0;
    const bySide: Record<string, number[]> = {};
    for (const e of document.querySelectorAll(".mg-d")) {
      if (!e.getClientRects().length) continue;
      const q = e.getBoundingClientRect();
      const k =
        e.closest(".mg")!.classList[1] +
        (e.classList.contains("mg-l") ? "l" : "r");
      (bySide[k] ||= []).push(q.left + q.width / 2);
    }
    for (const xs of Object.values(bySide))
      for (let i = 0; i < xs.length; i++)
        for (let j = i + 1; j < xs.length; j++)
          if (Math.abs(xs[i]! - xs[j]!) < 30) aligned++;
    return { n: doodles.length, obs: obs.length, out, aligned };
  });
  at("closing the page");
  await page.close();
  running.delete(name);
  sessions.delete(name);
  return r;
}

// JOBS page widths at a time, each in its own page; the rows print in PAGES, then WIDTHS order
const tasks = PAGES.flatMap((path) => WIDTHS.map((w) => ({ path, w })));
running.set("the browser", { step: "launching", since: Date.now() });
const browser = await chromium.launch();
watched = browser;
running.delete("the browser");
const results: Check[] = [];
let next = 0;
await Promise.all(
  Array.from({ length: Math.min(JOBS, tasks.length) }, async () => {
    while (next < tasks.length) {
      const i = next++;
      results[i] = await check(browser, tasks[i].path, tasks[i].w);
    }
  })
);
running.set("the browser", { step: "closing", since: Date.now() });
await browser.close();
clearInterval(watchdog);
let total = 0;
tasks.forEach(({ path, w }, i) => {
  const r = results[i];
  total += r.out.length;
  if (i === 0 || tasks[i - 1].path !== path) console.log(`/${path}`);
  console.log(
    `${String(w).padStart(4)}  doodles=${String(r.n).padStart(2)}  obstacles=${r.obs}  aligned<30px=${r.aligned}  overlaps=${r.out.length}${r.out.length ? `  ${[...new Set(r.out)].join("; ")}` : ""}`
  );
});
server?.close();
console.log(
  total ? `qa:doodles FAIL: ${total} overlaps` : "qa:doodles PASS: no overlaps"
);
if (total) process.exitCode = 1;
