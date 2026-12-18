/**
 * Local stand-in for pi-dash's Gift a Smile API (src/lib/gift-a-smile/api.ts), with CORS, for development and the QA
 * script. Everything it serves is made up: a seeded list of several hundred Wishes from eight items and six
 * neighbourhoods. No real child, centre or wishlist is in it.
 *   bun scripts/qa/mock-gift-a-smile.ts                 serves http://127.0.0.1:8789/api/gift-a-smile
 *   PUBLIC_GIFT_A_SMILE_API=http://127.0.0.1:8789/api/gift-a-smile bun run dev
 * Switches (each also resets the Wishes to the seeded list):
 *   curl -X POST 127.0.0.1:8789/mock/campaign/open     what the Campaign is: none | draft | open | closed |
 *                                                      handed_over, or how the API fails: error | missing | bad | slow
 * While it runs:
 *   curl -X POST 127.0.0.1:8789/mock/fund/5            someone else pays for 5 available Wishes
 *   curl -X POST 127.0.0.1:8789/mock/hold/<wish id>    someone else starts paying for one Wish
 *   curl -X POST 127.0.0.1:8789/mock/down/1            /status stops answering (0 brings it back)
 */
// a module, so its names stay its own (the other mock declares the same ones)
export {};

const PORT = Number(process.env.PORT ?? 8789);
const PREFIX = "/api/gift-a-smile";

const ITEMS = [
  { item: "Badminton set", price: 450 },
  { item: "Cricket bat", price: 600 },
  { item: "School kit", price: 500 },
  { item: "Lunch box", price: 300 },
  { item: "Football", price: 400 },
  { item: "Colour set", price: 250 },
  { item: "School bag", price: 550 },
  { item: "Water bottle", price: 200 },
];
const PLACES = [
  "Bellandur",
  "Iblur",
  "Kasavanahalli",
  "Haralur",
  "Agara",
  "Sarjapur Road",
].map((p) => `${p}, Bengaluru`);
const TOTAL = 640;

type WishState = "available" | "held" | "funded";
interface MockWish {
  id: string;
  age: number;
  neighbourhood: string;
  item: string;
  price: number;
  state: WishState;
}

/** a small seeded generator, so every run serves the same list */
function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1_664_525 + 1_013_904_223) % 4_294_967_296;
    return s / 4_294_967_296;
  };
}

function makeWishes(): MockWish[] {
  const rnd = seeded(7);
  return Array.from({ length: TOTAL }, (_, i) => {
    const it = ITEMS[Math.floor(rnd() * rnd() * ITEMS.length)]!;
    const taken = rnd();
    return {
      // short and opaque, like pi-dash's public ids
      id: (Math.floor(rnd() * 36 ** 6) + i * 36 ** 6)
        .toString(36)
        .padStart(8, "w"),
      age: 5 + Math.floor(rnd() * 11),
      neighbourhood: PLACES[Math.floor(rnd() * PLACES.length)]!,
      ...it,
      state: taken < 0.3 ? "funded" : taken < 0.32 ? "held" : "available",
    };
  });
}

let mode = process.env.MODE ?? "open";
let wishes = makeWishes();
let down = false;

const campaign = (status: string) => ({
  slug: "2027",
  title: "Gift a Smile 2027",
  opensAt: "2027-01-04T03:30:00.000Z",
  closesAt: "2027-01-25T18:29:00.000Z",
  handoverDates: ["2027-02-07", "2027-02-08"],
  status,
  results:
    status === "handed_over"
      ? {
          granted: TOTAL,
          byDonors: 402,
          byFundraisers: 96,
          byCompanies: 80,
          covered: 62,
          neighbourhoods: PLACES,
          photos: [],
        }
      : null,
});

const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, PATCH, OPTIONS",
  "access-control-allow-headers": "content-type",
};
const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: cors });
const STATES = ["none", "draft", "open", "closed", "handed_over"];

function control(parts: string[]): Response {
  const [what, arg = ""] = parts;
  if (what === "campaign") {
    mode = arg;
    wishes = makeWishes();
    down = false;
    return new Response(mode);
  }
  if (what === "fund") {
    const free = wishes.filter((w) => w.state === "available");
    for (const w of free.slice(0, Number(arg) || 1)) w.state = "funded";
    return new Response("ok");
  }
  if (what === "hold") {
    const wish = wishes.find((w) => w.id === arg);
    if (wish) wish.state = "held";
    return new Response(wish ? "ok" : "unknown wish");
  }
  if (what === "down") {
    down = arg !== "0";
    return new Response(String(down));
  }
  return new Response("unknown switch", { status: 404 });
}

function feed(): Response {
  if (mode === "none") return json({ campaign: null });
  return json({
    campaign: campaign(mode),
    // after handover the individual Wishes come down
    wishes:
      mode === "handed_over"
        ? []
        : wishes.map(({ state: _state, ...publicFields }) => publicFields),
  });
}

function wishStatus(): Response {
  const ids = (state: WishState) =>
    wishes.filter((w) => w.state === state).map((w) => w.id);
  const funded = ids("funded");
  const unavailable = ids("held");
  return json({
    status: mode,
    counts: {
      total: wishes.length,
      available: wishes.length - funded.length - unavailable.length,
      funded: funded.length,
    },
    unavailable,
    funded,
  });
}

Bun.serve({
  port: PORT,
  hostname: "127.0.0.1",
  async fetch(req) {
    const { pathname } = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    if (pathname.startsWith("/mock/"))
      return control(pathname.slice(6).split("/"));
    if (!pathname.startsWith(`${PREFIX}/`))
      return new Response("not found", { status: 404 });
    const path = pathname.slice(PREFIX.length);

    if (mode === "missing") return json({ error: "not_found" }, 404);
    if (mode === "error") return json({ error: "boom" }, 500);
    if (mode === "bad") return json({ nope: true });
    if (mode === "slow") await Bun.sleep(9000);
    if (!STATES.includes(mode)) return json({ error: "unknown mode" }, 500);

    if (req.method === "GET" && path === "/feed") return feed();
    if (req.method === "GET" && path === "/status")
      return down || mode === "none"
        ? json({ error: "unavailable" }, 503)
        : wishStatus();
    return json({ error: "not_found" }, 404);
  },
});
console.log(
  `mock Gift a Smile API on http://127.0.0.1:${PORT}${PREFIX} (campaign: ${mode})`
);
