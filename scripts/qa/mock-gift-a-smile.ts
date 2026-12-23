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
 *   curl -X POST 127.0.0.1:8789/mock/fund/5/<id>,<id>  the same, leaving those Wishes alone
 *   curl -X POST 127.0.0.1:8789/mock/hold/<wish id>    someone else starts paying for one Wish
 *   curl -X POST 127.0.0.1:8789/mock/down/1            /status stops answering (0 brings it back)
 * The checkout (the page loads the stand-ins for Turnstile and Razorpay Checkout from here, /stand-in/*.js):
 *   curl -X POST 127.0.0.1:8789/mock/baskets/lost      how POST /baskets answers next: ok | lost (the first Wish is
 *                                                      taken) | lostall | closed | invalid | busy | down | error | dropped
 *                                                      (the Basket is made, the answer is lost once)
 *   curl -X POST 127.0.0.1:8789/mock/confirm/partly    what a paid Basket becomes: paid | pending (twice, then paid) |
 *                                                      partly (the last Wish is refunded) | refunded | error |
 *                                                      refused (confirm answers 400, GET says paid)
 * Fundraisers (all made up): /gift-a-smile/f/rao-family/ is live, acme-team is a company's, ended is closed, waiting
 * is not approved yet (404 in public). Management links: /gift-a-smile/fundraise/manage/#t=mock-token-live-0001,
 * mock-token-waiting-0001, mock-token-ended-0001.
 *   curl -X POST 127.0.0.1:8789/mock/fundraisers/busy  how POST /fundraisers answers: ok | closed | invalid | busy | error
 *   curl -X POST 127.0.0.1:8789/mock/end/rao-family    that Fundraiser ends
 *   curl -X POST 127.0.0.1:8789/mock/manage/error      how PATCH .../manage/:token answers: ok | invalid | busy | error
 *   curl -X POST 127.0.0.1:8789/mock/settle/paid       the newest Basket outside Checkout: paid (a UPI approval the
 *                                                      page never heard of) | expired
 *   curl -X POST 127.0.0.1:8789/mock/close             the wishlist closes, and the Wishes and Baskets stay
 *   curl -X POST 127.0.0.1:8789/mock/stale/1           /status goes on listing released Wishes as held, like a
 *                                                      status cached from before the release (0 ends it)
 *   curl 127.0.0.1:8789/mock/log                       the Baskets asked for and the calls made, for the QA script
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
let basketMode = "ok";
let confirmMode = "paid";
interface Basket {
  id: string;
  wishes: string[];
  /** the Fundraiser the payment counts to, and the name it shows */
  fundraiser: { slug: string; name: string } | null;
  paid: boolean;
  expired: boolean;
  asked: number;
  clientKey: string;
  order: unknown;
}
let stale = false;
/** Wishes released while /status is stale */
let lagging: string[] = [];
let baskets: Basket[] = [];
let fundraiserMode = "ok";
let manageMode = "ok";
interface MockFundraiser {
  slug: string;
  title: string;
  story: string;
  goal: number;
  funded: number;
  status: "unconfirmed" | "pending" | "live" | "closed";
  company: null | { name: string; logoUrl: string | null };
  contributors: { name: string; wishes: number }[];
  pendingEdit: null | { title: string; story: string };
  token: string;
}
const makeFundraisers = (): MockFundraiser[] => [
  {
    slug: "rao-family",
    title: "The Rao family’s wishes",
    story:
      "Every new year our family picks a cause together.\nThis year it is Gift a Smile. Join us and pick a wish or two.",
    goal: 25,
    funded: 9,
    status: "live",
    company: null,
    contributors: [
      { name: "Asha", wishes: 4 },
      { name: "A friend", wishes: 3 },
      { name: "Vikram", wishes: 2 },
    ],
    pendingEdit: null,
    token: "mock-token-live-0001",
  },
  {
    slug: "acme-team",
    title: "Acme Robotics grants 100 wishes",
    story: "Our Bengaluru office is granting wishes together this January.",
    goal: 100,
    funded: 100,
    status: "live",
    company: { name: "Acme Robotics", logoUrl: null },
    contributors: [{ name: "Acme Robotics", wishes: 80 }],
    pendingEdit: null,
    token: "mock-token-acme-00001",
  },
  {
    slug: "ended",
    title: "Class of 2010",
    story: "Our batch, back together for the children.",
    goal: 20,
    funded: 12,
    status: "closed",
    company: null,
    contributors: [{ name: "Meera", wishes: 12 }],
    pendingEdit: null,
    token: "mock-token-ended-0001",
  },
  {
    slug: "waiting",
    title: "Fourth floor friends",
    story: "The fourth floor is granting wishes this year.",
    goal: 10,
    funded: 0,
    status: "unconfirmed",
    company: null,
    contributors: [],
    pendingEdit: null,
    token: "mock-token-waiting-0001",
  },
];
let fundraisers = makeFundraisers();
/** what the page sent and called, for the QA script to read */
let log: { requests: unknown[]; calls: string[] } = { requests: [], calls: [] };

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
  const [what, arg = "", rest = ""] = parts;
  if (what === "campaign") {
    mode = arg;
    wishes = makeWishes();
    down = false;
    basketMode = "ok";
    confirmMode = "paid";
    baskets = [];
    fundraisers = makeFundraisers();
    fundraiserMode = "ok";
    manageMode = "ok";
    stale = false;
    lagging = [];
    log = { requests: [], calls: [] };
    return new Response(mode);
  }
  if (what === "baskets") return new Response((basketMode = arg));
  if (what === "confirm") return new Response((confirmMode = arg));
  if (what === "fundraisers") return new Response((fundraiserMode = arg));
  if (what === "manage") return new Response((manageMode = arg));
  if (what === "end") {
    const ended = fundraisers.find((f) => f.slug === arg);
    if (ended) ended.status = "closed";
    return new Response(ended ? "closed" : "unknown fundraiser");
  }
  if (what === "log") return json({ ...log, baskets });
  if (what === "settle") {
    const basket = baskets.at(-1);
    if (basket && arg === "paid") basket.paid = true;
    if (basket && arg === "expired") {
      basket.expired = true;
      set(basket.wishes, "available");
    }
    return new Response(basket ? arg : "no basket");
  }
  if (what === "close") return new Response((mode = "closed"));
  if (what === "stale") {
    stale = arg !== "0";
    if (!stale) lagging = [];
    return new Response(String(stale));
  }
  if (what === "fund") {
    const spared = rest.split(",");
    const free = wishes.filter(
      (w) => w.state === "available" && !spared.includes(w.id)
    );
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
  const unavailable = [...ids("held"), ...lagging];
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

const set = (ids: string[], state: WishState) => {
  for (const w of wishes) if (ids.includes(w.id)) w.state = state;
};

async function createBasket(req: Request): Promise<Response> {
  const body = (await req.json()) as {
    wishes?: string[];
    clientKey?: string;
    donor?: { name?: string };
    fundraiser?: { slug: string; showAs: string } | null;
    whatsappOptIn?: unknown;
  };
  log.requests.push(body);
  // pi-dash needs the donor's answer either way, so a missing one is refused like any bad field
  if (typeof body.whatsappOptIn !== "boolean")
    return json(
      { error: "invalid", fields: { whatsappOptIn: "true or false" } },
      422
    );
  // a repeat of a request whose answer was lost: the same Basket, not a second Hold
  const repeat = baskets.find(
    (b) => b.clientKey && b.clientKey === body.clientKey
  );
  if (repeat) return json(repeat.order, 201);
  const asked = (body.wishes ?? [])
    .map((id) => wishes.find((w) => w.id === id))
    .filter((w) => w !== undefined);
  if (basketMode === "error") return json({ error: "boom" }, 500);
  if (basketMode === "busy") return json({ error: "rate_limited" }, 429);
  if (basketMode === "down") return json({ error: "payment_unavailable" }, 503);
  if (basketMode === "closed") {
    mode = "closed";
    return json({ error: "closed" }, 403);
  }
  if (basketMode === "invalid")
    return json(
      { error: "invalid", fields: { "donor.email": "not deliverable" } },
      422
    );
  if (!asked.length || asked.length > 10)
    return json({ error: "invalid", fields: { wishes: "1 to 10" } }, 422);
  // someone else got there first: once, so the donor's next try goes through
  const taken =
    basketMode === "lost"
      ? asked.slice(0, 1)
      : basketMode === "lostall"
        ? asked
        : asked.filter((w) => w.state !== "available");
  if (basketMode === "lost" || basketMode === "lostall") {
    set(
      taken.map((w) => w.id),
      "funded"
    );
    basketMode = "ok";
  }
  if (taken.length)
    return json(
      { error: "wishes_unavailable", unavailable: taken.map((w) => w.id) },
      409
    );
  const id = `b${baskets.length + 1}mock`;
  const basket: Basket = {
    id,
    wishes: asked.map((w) => w.id),
    fundraiser: body.fundraiser
      ? {
          slug: body.fundraiser.slug,
          name:
            body.fundraiser.showAs === "friend"
              ? "A friend"
              : (body.donor?.name?.split(" ")[0] ?? "A friend"),
        }
      : null,
    paid: false,
    expired: false,
    asked: 0,
    clientKey: body.clientKey ?? "",
    order: {
      basketId: id,
      orderId: `order_mock${baskets.length + 1}`,
      keyId: "rzp_test_mock",
      amount: asked.reduce((sum, w) => sum + w.price, 0) * 100,
      currency: "INR",
      holdExpiresAt: new Date(Date.now() + 10 * 60_000).toISOString(),
      checkoutTimeoutSeconds: 480,
    },
  };
  baskets.push(basket);
  set(basket.wishes, "held");
  if (basketMode === "dropped") {
    basketMode = "ok";
    return json({ error: "boom" }, 500);
  }
  return json(basket.order, 201);
}

/** POST confirm (which makes it paid) and GET /baskets/:id share an answer */
function basketState(basket: Basket): Response {
  if (!basket.paid)
    return json({
      status: basket.expired ? "expired" : "open",
      funded: [],
      refunded: [],
      receipt: false,
    });
  basket.asked++;
  if (confirmMode === "error") return json({ error: "boom" }, 500);
  if (confirmMode === "pending" && basket.asked < 3)
    return json({
      status: "pending",
      funded: [],
      refunded: [],
      receipt: false,
    });
  const refunded =
    confirmMode === "refunded"
      ? basket.wishes
      : confirmMode === "partly"
        ? basket.wishes.slice(-1)
        : [];
  const funded = basket.wishes.filter((id) => !refunded.includes(id));
  // a refunded Wish went to whoever got there first, so it is funded all the same
  set(basket.wishes, "funded");
  const counted = fundraisers.find((f) => f.slug === basket.fundraiser?.slug);
  if (counted && basket.fundraiser && funded.length && basket.asked === 1) {
    counted.funded += funded.length;
    const { name } = basket.fundraiser;
    const before = counted.contributors.find((c) => c.name === name);
    if (before) before.wishes += funded.length;
    else counted.contributors.push({ name, wishes: funded.length });
  }
  return json({
    status:
      confirmMode === "refunded"
        ? "refunded"
        : confirmMode === "partly"
          ? "partly_refunded"
          : "paid",
    funded,
    refunded,
    receipt: true,
  });
}

function basketRoute(req: Request, path: string): Promise<Response> | Response {
  if (path === "/baskets") return createBasket(req);
  const [, id, action] =
    /^\/baskets\/([^/]+)(?:\/(confirm|release))?$/.exec(path) ?? [];
  const basket = baskets.find((b) => b.id === id);
  if (!basket || (req.method === "GET") !== (action === undefined))
    return json({ error: "not_found" }, 404);
  if (!action) return basketState(basket);
  log.calls.push(`${action} ${basket.id}`);
  if (action === "confirm") {
    basket.paid = true;
    // the proof is turned down, and the payment is real all the same (pi-dash heard of it from Razorpay)
    if (confirmMode === "refused")
      return json({ error: "invalid_signature" }, 400);
    return basketState(basket);
  }
  // a payment on the order keeps the Holds; the answer is the same either way
  if (!basket.paid) {
    set(basket.wishes, "available");
    if (stale) lagging.push(...basket.wishes);
  }
  return new Response(null, { status: 204, headers: cors });
}

const shared = ({ token: _t, pendingEdit: _p, ...f }: MockFundraiser) => f;
const managed = ({ token: _t, company: _c, ...f }: MockFundraiser) => f;
const refuse = (how: string, field: string): Response | null =>
  how === "error"
    ? json({ error: "boom" }, 500)
    : how === "busy"
      ? json({ error: "rate_limited" }, 429)
      : how === "closed"
        ? json({ error: "closed" }, 403)
        : how === "invalid"
          ? json({ error: "invalid", fields: { [field]: "not allowed" } }, 422)
          : null;

async function fundraiserRoute(req: Request, path: string): Promise<Response> {
  if (req.method === "POST" && path === "/fundraisers") {
    const body = (await req.json()) as {
      title?: string;
      story?: string;
      goal?: number;
    };
    log.requests.push(body);
    const refused = refuse(fundraiserMode, "title");
    if (refused) return refused;
    fundraisers.push({
      slug: `new-${fundraisers.length}`,
      title: body.title ?? "",
      story: body.story ?? "",
      goal: body.goal ?? 1,
      funded: 0,
      status: "unconfirmed",
      company: null,
      contributors: [],
      pendingEdit: null,
      token: `mock-token-new-${String(fundraisers.length).padStart(5, "0")}`,
    });
    return json({ status: "unconfirmed" }, 202);
  }
  const [, token] = /^\/fundraisers\/manage\/([^/]+)$/.exec(path) ?? [];
  if (token) {
    const mine = fundraisers.find((f) => f.token === token);
    if (!mine) return json({ error: "not_found" }, 404);
    // opening the emailed link is what confirms the organiser's address
    if (mine.status === "unconfirmed") mine.status = "pending";
    if (req.method === "GET") return json(managed(mine));
    if (req.method !== "PATCH") return json({ error: "not_found" }, 404);
    const change = (await req.json()) as {
      title?: string;
      story?: string;
      close?: boolean;
    };
    log.calls.push(`manage ${mine.slug} ${JSON.stringify(change)}`);
    const refused = refuse(manageMode, "story");
    if (refused) return refused;
    if (mine.status === "closed") return json({ error: "closed" }, 409);
    if (change.close) mine.status = "closed";
    else if (mine.status === "live")
      mine.pendingEdit = {
        title: change.title ?? mine.title,
        story: change.story ?? mine.story,
      };
    else
      Object.assign(mine, {
        title: change.title ?? mine.title,
        story: change.story ?? mine.story,
      });
    return json(managed(mine));
  }
  const [, slug] = /^\/fundraisers\/([^/]+)$/.exec(path) ?? [];
  const found = fundraisers.find(
    (f) => f.slug === slug && (f.status === "live" || f.status === "closed")
  );
  return req.method === "GET" && found
    ? json(shared(found))
    : json({ error: "not_found" }, 404);
}

/** Turnstile's script, reduced to what the page calls: a token straight away. */
const TURNSTILE_JS = `window.turnstile = {
  render(el, o) { el.dataset.standIn = "turnstile"; this.o = o; this.reset(); return "w1"; },
  reset() { setTimeout(() => this.o.callback("mock-token-" + Date.now()), 30); }
};`;
/** Razorpay Checkout's script, reduced to a dialog a donor can pay in or close. Like the real one it closes itself
 *  when its time runs out, and says so through ondismiss. */
const CHECKOUT_JS = `window.Razorpay = class {
  constructor(o) { this.o = o; }
  open() {
    const o = this.o, d = this.d = document.createElement("dialog");
    d.id = "mock-razorpay";
    d.dataset.order = o.order_id; d.dataset.key = o.key; d.dataset.amount = o.amount; d.dataset.timeout = o.timeout;
    d.dataset.contact = o.prefill.contact;
    d.innerHTML = "<p><b>" + o.name + "</b> (stand-in for Razorpay Checkout)</p><p>" + o.description + ": INR " + o.amount / 100 +
      "</p><button data-do=pay>Pay</button> <button data-do=close>Close</button>";
    d.addEventListener("cancel", (e) => e.preventDefault());
    d.addEventListener("click", (e) => {
      const what = e.target.dataset && e.target.dataset.do;
      if (!what) return;
      this.close();
      if (what === "pay") o.handler({ razorpay_payment_id: "pay_mock1", razorpay_order_id: o.order_id, razorpay_signature: "sig" });
      else o.modal.ondismiss();
    });
    document.body.append(d);
    d.showModal();
    setTimeout(() => { if (d.isConnected) { this.close(); o.modal.ondismiss(); } }, o.timeout * 1000);
  }
  close() { if (this.d) this.d.remove(); }
};`;
const script = (body: string) =>
  new Response(body, {
    headers: { ...cors, "content-type": "text/javascript" },
  });

Bun.serve({
  port: PORT,
  hostname: "127.0.0.1",
  async fetch(req) {
    const { pathname } = new URL(req.url);
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    if (pathname === "/stand-in/turnstile.js") return script(TURNSTILE_JS);
    if (pathname === "/stand-in/checkout.js") return script(CHECKOUT_JS);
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
    if (path.startsWith("/fundraisers")) return fundraiserRoute(req, path);
    if (path.startsWith("/baskets")) {
      // a wishlist that closed takes no new Baskets, and still settles the ones it has
      if (path === "/baskets" && mode !== "open")
        return json({ error: "closed" }, 403);
      return basketRoute(req, path);
    }
    return json({ error: "not_found" }, 404);
  },
});
console.log(
  `mock Gift a Smile API on http://127.0.0.1:${PORT}${PREFIX} (campaign: ${mode})`
);
