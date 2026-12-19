/**
 * pi-dash's Gift a Smile API: every request the site makes and the shape of every answer, in this one module, so a
 * change to the contract is a change here. Base: PUBLIC_GIFT_A_SMILE_API, the address up to and including the
 * prefix (https://dash.proudindian.ngo/api/gift-a-smile). JSON, CORS for this site, no cookies.
 * Shared by the build (load.ts) and the browser (src/scripts/gift-a-smile/), so it has no dependencies. Answers are
 * untrusted: each is checked, and a wrong shape counts as a failed request.
 */

/** null when the variable is unset: the page is then the "before opening" story without a date */
export const API: string | null =
  import.meta.env.PUBLIC_GIFT_A_SMILE_API?.trim().replace(/\/+$/, "") || null;

/** The most Wishes in one payment (pi-dash enforces it too). */
export const MAX_WISHES = 10;

export type CampaignStatus = "draft" | "open" | "closed" | "handed_over";

/** What the public may know about a Wish, and nothing else: no name, centre, gender or class ever leaves pi-dash. */
export interface Wish {
  /** short and opaque */
  id: string;
  age: number;
  /** the public place label, e.g. "Bellandur, Bengaluru" */
  neighbourhood: string;
  /** e.g. "Badminton set"; many Wishes share an item and its price */
  item: string;
  /** whole rupees, all-in */
  price: number;
}

export interface Results {
  granted: number;
  byDonors: number;
  byFundraisers: number;
  byCompanies: number;
  /** paid from Proud Indian's general funds */
  covered: number;
  neighbourhoods: string[];
  photos: { url: string; alt: string }[];
}

export interface Campaign {
  slug: string;
  title: string;
  /** ISO 8601 */
  opensAt: string;
  closesAt: string;
  /** ISO dates of the handover days; may be empty */
  handoverDates: string[];
  status: CampaignStatus;
  /** published after handover */
  results: Results | null;
}

interface Feed {
  /** null between seasons */
  campaign: Campaign | null;
  wishes: Wish[];
}

export interface Status {
  status: CampaignStatus;
  counts: { total: number; available: number; funded: number };
  /** Wish ids someone is paying for right now */
  unavailable: string[];
  /** Wish ids already paid for */
  funded: string[];
}

type Json = Record<string, unknown>;
const obj = (v: unknown): v is Json =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): v is string => typeof v === "string";
const count = (v: unknown): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= 0;
const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter(str) : [];
const STATUSES = new Set<string>(["draft", "open", "closed", "handed_over"]);
/** ids go into attributes and URLs, so only plain ones are accepted */
const ID = /^[\w-]{1,40}$/;

function parseWish(v: unknown): Wish | null {
  if (!obj(v)) return null;
  const { id, age, neighbourhood, item, price } = v;
  if (!(str(id) && ID.test(id) && str(neighbourhood) && str(item))) return null;
  if (!(count(age) && age > 0 && age < 19 && count(price) && price > 0))
    return null;
  if (!(neighbourhood.trim() && item.trim())) return null;
  return {
    id,
    age,
    neighbourhood: neighbourhood.trim(),
    item: item.trim(),
    price,
  };
}

function parseResults(v: unknown): Results | null {
  if (!obj(v)) return null;
  const { granted, byDonors, byFundraisers, byCompanies, covered } = v;
  if (![granted, byDonors, byFundraisers, byCompanies, covered].every(count))
    return null;
  return {
    granted: granted as number,
    byDonors: byDonors as number,
    byFundraisers: byFundraisers as number,
    byCompanies: byCompanies as number,
    covered: covered as number,
    neighbourhoods: strings(v.neighbourhoods),
    // photos are shown as images, so only https addresses
    photos: (Array.isArray(v.photos) ? v.photos : []).flatMap((p) =>
      obj(p) && str(p.url) && p.url.startsWith("https://") && str(p.alt)
        ? [{ url: p.url, alt: p.alt }]
        : []
    ),
  };
}

function parseCampaign(v: unknown): Campaign | null {
  if (!obj(v)) return null;
  const { slug, title, opensAt, closesAt, status } = v;
  if (!(str(slug) && str(title) && str(opensAt) && str(closesAt))) return null;
  if (!(str(status) && STATUSES.has(status))) return null;
  if (Number.isNaN(Date.parse(opensAt)) || Number.isNaN(Date.parse(closesAt)))
    return null;
  return {
    slug,
    title,
    opensAt,
    closesAt,
    handoverDates: strings(v.handoverDates).filter(
      (d) => !Number.isNaN(Date.parse(d))
    ),
    status: status as CampaignStatus,
    results: parseResults(v.results),
  };
}

/** null when the shape is wrong; single malformed Wishes are dropped */
function parseFeed(json: unknown): Feed | null {
  if (!obj(json) || !("campaign" in json)) return null;
  if (json.campaign === null) return { campaign: null, wishes: [] };
  const campaign = parseCampaign(json.campaign);
  if (!campaign) return null;
  const seen = new Set<string>();
  const wishes = (Array.isArray(json.wishes) ? json.wishes : [])
    .map(parseWish)
    .filter((w): w is Wish => {
      if (!w || seen.has(w.id)) return false;
      seen.add(w.id);
      return true;
    });
  return { campaign, wishes };
}

function parseStatus(json: unknown): Status | null {
  if (!obj(json) || !obj(json.counts)) return null;
  const { status, counts } = json;
  if (!(str(status) && STATUSES.has(status))) return null;
  const { total, available, funded } = counts;
  if (!(count(total) && count(available) && count(funded))) return null;
  return {
    status: status as CampaignStatus,
    counts: { total, available, funded },
    unavailable: strings(json.unavailable),
    funded: strings(json.funded),
  };
}

/** A request that did not give a usable answer: `status` is the HTTP status, 0 when nothing came back. */
class ApiError extends Error {
  status: number;
  body: unknown;
  constructor(status: number, why: string, body?: unknown) {
    super(why);
    this.status = status;
    this.body = body;
  }
}

async function request(
  path: string,
  timeout: number,
  init?: { method: "POST" | "PATCH"; body?: unknown }
): Promise<{ status: number; body: unknown }> {
  if (!API) throw new ApiError(0, "PUBLIC_GIFT_A_SMILE_API is not set");
  let res: Response;
  try {
    res = await fetch(API + path, {
      method: init?.method ?? "GET",
      signal: AbortSignal.timeout(timeout),
      headers: {
        accept: "application/json",
        ...(init?.body === undefined
          ? {}
          : { "content-type": "application/json" }),
      },
      body: init?.body === undefined ? undefined : JSON.stringify(init.body),
      credentials: "omit",
    });
  } catch (error) {
    throw new ApiError(0, `${API}${path} failed (${(error as Error).message})`);
  }
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    // Cloudflare marks a bot challenge with cf-mitigated, which tells it apart from the dashboard's own answer
    const mitigated = res.headers.get("cf-mitigated");
    throw new ApiError(
      res.status,
      `${API}${path} answered ${res.status}${mitigated ? ` (Cloudflare ${mitigated})` : ""}`,
      body
    );
  }
  return { status: res.status, body };
}

const shaped = <T>(path: string, value: T | null): T => {
  if (value === null)
    throw new ApiError(0, `${API}${path} returned an unexpected shape`);
  return value;
};

/** GET /feed: the Campaign and every Wish's public fields. Read when the site is built. */
export const getFeed = async (timeout: number) =>
  shaped("/feed", parseFeed((await request("/feed", timeout)).body));

/** GET /status: which Wishes are taken, and the counters. Read by the browser on load and every 30 seconds. */
export const getStatus = async (timeout = 6000) =>
  shaped("/status", parseStatus((await request("/status", timeout)).body));

interface BasketAddress {
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
}

/** What `POST /baskets` takes. PAN and address go straight to pi-dash, never through Razorpay. */
export interface BasketRequest {
  /** 1 to MAX_WISHES Wish ids */
  wishes: string[];
  donor: { name: string; email: string; phone: string };
  /** every donation: the receipt carries it */
  address: BasketAddress;
  /** only when the donor asked for an 80G receipt. `address` repeats the one above for pi-dash versions that read
   *  it only here */
  receipt: null | { pan: string; address: BasketAddress };
  /** the donor's words for every child, or null for the standard greeting */
  message: string | null;
  /** a different message for single children, by Wish id */
  messages: Record<string, string>;
  signOff: { kind: "first_name" | "custom" | "friend"; text?: string };
  /** set when the Wishes are funded through a Fundraiser's page */
  fundraiser: null | { slug: string; showAs: "first_name" | "friend" };
  /** the version of the wishlist privacy notice the donor accepted */
  /** the donor ticked "Also message me on WhatsApp": the confirmation and the note after handover go there too */
  whatsappOptIn: boolean;
  noticeVersion: string;
  turnstileToken: string;
  /** a UUID the page makes for each Pay press: a repeat with the same key gets the same Basket, not a second Hold */
  clientKey: string;
}

/** A Razorpay order for a Basket whose Wishes are now held. */
export interface Order {
  basketId: string;
  orderId: string;
  /** Razorpay's public key id; it comes from here, never from the build */
  keyId: string;
  /** paise */
  amount: number;
  currency: "INR";
  holdExpiresAt: string;
  /** how long Razorpay Checkout may stay open */
  checkoutTimeoutSeconds: number;
}

export type BasketAnswer =
  | { kind: "order"; order: Order }
  /** 409: nothing is held; these Wishes were taken a moment ago */
  | { kind: "unavailable"; unavailable: string[] }
  /** 403: the wishlist has closed */
  | { kind: "closed" }
  /** 422: what to fix, by the request's field path ("donor.email", "receipt.pan") */
  | { kind: "invalid"; fields: Record<string, string> }
  /** 429 */
  | { kind: "busy" }
  /** 503 payment_unavailable: pi-dash can't reach Razorpay, and nothing is held */
  | { kind: "down" };

/** Where a Basket stands. "open" has no payment yet, "pending" has one pi-dash is still waiting to hear about (ask
 *  again shortly), and "expired" ran out of time unpaid. */
export interface BasketState {
  status:
    | "open"
    | "pending"
    | "paid"
    | "partly_refunded"
    | "refunded"
    | "expired";
  funded: string[];
  /** Wishes someone else got to first: their price is refunded */
  refunded: string[];
  /** a receipt is on its way */
  receipt: boolean;
}

/** What Razorpay Checkout hands its handler after a payment. */
export interface PaymentProof {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

function parseOrder(json: unknown): Order | null {
  if (!obj(json)) return null;
  const { basketId, orderId, keyId, amount, holdExpiresAt } = json;
  if (!(str(basketId) && ID.test(basketId) && str(orderId) && str(keyId)))
    return null;
  if (!(count(amount) && amount > 0 && json.currency === "INR")) return null;
  const seconds = json.checkoutTimeoutSeconds;
  return {
    basketId,
    orderId,
    keyId,
    amount,
    currency: "INR",
    holdExpiresAt: str(holdExpiresAt) ? holdExpiresAt : "",
    // Razorpay's own limits; 8 minutes when pi-dash doesn't say
    checkoutTimeoutSeconds:
      count(seconds) && seconds >= 60 && seconds <= 1800 ? seconds : 480,
  };
}

/** POST /baskets: holds the Wishes and creates the Razorpay order. The refusals the page handles come back as
 *  answers; anything else (no network, a 500, a wrong shape) throws. */
export async function createBasket(body: BasketRequest): Promise<BasketAnswer> {
  try {
    const order = parseOrder(
      (await request("/baskets", 20_000, { method: "POST", body })).body
    );
    return { kind: "order", order: shaped("/baskets", order) };
  } catch (error) {
    const answer =
      error instanceof ApiError && obj(error.body) ? error.body : {};
    if (
      error instanceof ApiError &&
      error.status === 409 &&
      answer.error === "wishes_unavailable"
    )
      return { kind: "unavailable", unavailable: strings(answer.unavailable) };
    if (
      error instanceof ApiError &&
      error.status === 503 &&
      answer.error === "payment_unavailable"
    )
      return { kind: "down" };
    return refusal(error);
  }
}
const BASKET = new Set<string>([
  "open",
  "pending",
  "paid",
  "partly_refunded",
  "refunded",
  "expired",
]);
function parseBasket(json: unknown): BasketState | null {
  if (!obj(json) || !str(json.status) || !BASKET.has(json.status)) return null;
  return {
    status: json.status as BasketState["status"],
    funded: strings(json.funded),
    refunded: strings(json.refunded),
    receipt: json.receipt === true,
  };
}

/** POST /baskets/:id/confirm, from Checkout's handler: pi-dash verifies the signature and says what the Basket became. */
export const confirmBasket = async (basketId: string, proof: PaymentProof) =>
  shaped(
    "/baskets/confirm",
    parseBasket(
      (
        await request(`/baskets/${basketId}/confirm`, 15_000, {
          method: "POST",
          body: proof,
        })
      ).body
    )
  );

/** GET /baskets/:id: where the Basket stands, for when Checkout ended without telling the page (closed after a UPI
 *  approval, a reload, a tab the phone put away). */
export const getBasket = async (basketId: string) =>
  shaped(
    "/baskets/:id",
    parseBasket((await request(`/baskets/${basketId}`, 8000)).body)
  );

/** POST /baskets/:id/release, when Checkout closed without a payment: pi-dash frees the Holds at once, unless
 *  Razorpay shows a payment attempt on the order, and answers 204 either way. Best effort, and it never rejects;
 *  the Holds lapse by themselves otherwise. */
export async function releaseBasket(basketId: string) {
  if (!API) return;
  await fetch(`${API}/baskets/${basketId}/release`, {
    method: "POST",
    credentials: "omit",
    signal: AbortSignal.timeout(6000),
  }).catch(() => undefined);
}

// ---------- Fundraisers: shared pages that count the Wishes funded through them. They hold no money, reserve no
// Wishes, and never show an amount.

/** What a Fundraiser's page shows. Names are first names, or "A friend". */
export interface Contributor {
  name: string;
  wishes: number;
}
export interface Fundraiser {
  slug: string;
  title: string;
  story: string;
  /** in Wishes */
  goal: number;
  /** Wishes funded through this Fundraiser */
  funded: number;
  status: "live" | "closed";
  /** a company's Fundraiser carries its name and logo */
  company: null | { name: string; logoUrl: string | null };
  contributors: Contributor[];
}
/** What the organiser sees through their emailed link. Never emails, phones or amounts. */
export interface ManagedFundraiser extends Omit<
  Fundraiser,
  "status" | "company"
> {
  /** unconfirmed: the email link hasn't been opened; pending: a coordinator hasn't approved it yet */
  status: "unconfirmed" | "pending" | "live" | "closed";
  /** a change to the title or story that a coordinator hasn't approved yet */
  pendingEdit: null | { title: string; story: string };
}
export interface FundraiserRequest {
  name: string;
  email: string;
  phone: string;
  title: string;
  story: string;
  /** in Wishes */
  goal: number;
  turnstileToken: string;
}

/** slugs and management tokens go into URLs */
export const SLUG = /^[a-z0-9][a-z0-9-]{0,63}$/;
const TOKEN = /^[\w-]{16,200}$/;

function parseFundraiser<S extends string>(
  json: unknown,
  statuses: readonly S[]
) {
  if (!obj(json)) return null;
  const { slug, title, story, goal, funded, status } = json;
  if (!(str(slug) && SLUG.test(slug) && str(title) && str(story))) return null;
  if (!(count(goal) && goal > 0 && count(funded))) return null;
  if (!(str(status) && statuses.includes(status as S))) return null;
  const contributors = (
    Array.isArray(json.contributors) ? json.contributors : []
  ).flatMap((c): Contributor[] =>
    obj(c) && str(c.name) && count(c.wishes) && c.wishes > 0
      ? [{ name: c.name, wishes: c.wishes }]
      : []
  );
  return {
    slug,
    title,
    story,
    goal,
    funded,
    status: status as S,
    contributors,
  };
}

/** GET /fundraisers/:slug. null when pi-dash doesn't know the slug (or hasn't approved the Fundraiser yet). */
export async function getFundraiser(slug: string): Promise<Fundraiser | null> {
  if (!SLUG.test(slug)) return null;
  let body: unknown;
  try {
    ({ body } = await request(`/fundraisers/${slug}`, 8000));
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
  const base = shaped(
    "/fundraisers",
    parseFundraiser(body, ["live", "closed"] as const)
  );
  const company = obj(body) && obj(body.company) ? body.company : null;
  return {
    ...base,
    company:
      company && str(company.name)
        ? {
            name: company.name,
            // only an https address may become an <img>
            logoUrl:
              str(company.logoUrl) && company.logoUrl.startsWith("https://")
                ? company.logoUrl
                : null,
          }
        : null,
  };
}

export type FundraiserAnswer =
  /** 202: pi-dash has emailed the organiser their link */
  | { kind: "sent" }
  | { kind: "closed" }
  | { kind: "invalid"; fields: Record<string, string> }
  | { kind: "busy" };

/** the refusals a form shows its visitor; anything else is thrown again */
function refusal(
  error: unknown
):
  | { kind: "closed" }
  | { kind: "invalid"; fields: Record<string, string> }
  | { kind: "busy" } {
  if (!(error instanceof ApiError)) throw error;
  const answer = obj(error.body) ? error.body : {};
  if (error.status === 403 && answer.error === "closed")
    return { kind: "closed" };
  if (error.status === 422 && obj(answer.fields))
    return {
      kind: "invalid",
      fields: Object.fromEntries(
        Object.entries(answer.fields).filter(
          (entry): entry is [string, string] => str(entry[1])
        )
      ),
    };
  if (error.status === 429) return { kind: "busy" };
  throw error;
}

/** POST /fundraisers: creates an unconfirmed Fundraiser; pi-dash emails the organiser the link that confirms and
 *  manages it. */
export async function createFundraiser(
  body: FundraiserRequest
): Promise<FundraiserAnswer> {
  try {
    await request("/fundraisers", 20_000, { method: "POST", body });
    return { kind: "sent" };
  } catch (error) {
    return refusal(error);
  }
}

const MANAGED = ["unconfirmed", "pending", "live", "closed"] as const;
function parseManaged(json: unknown): ManagedFundraiser | null {
  const base = parseFundraiser(json, MANAGED);
  if (!base || !obj(json)) return null;
  const edit = json.pendingEdit;
  return {
    ...base,
    pendingEdit:
      obj(edit) && str(edit.title) && str(edit.story)
        ? { title: edit.title, story: edit.story }
        : null,
  };
}

/** GET /fundraisers/manage/:token, the organiser's emailed link. null when the token is unknown. */
export async function getManaged(
  token: string
): Promise<ManagedFundraiser | null> {
  if (!TOKEN.test(token)) return null;
  try {
    const { body } = await request(`/fundraisers/manage/${token}`, 8000);
    return shaped("/fundraisers/manage", parseManaged(body));
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

/** PATCH /fundraisers/manage/:token: a new title or story (approved again before it shows), or closing the page. */
export async function updateManaged(
  token: string,
  change: { title?: string; story?: string; close?: true }
): Promise<
  | { kind: "saved"; fundraiser: ManagedFundraiser }
  /** 409: the Fundraiser was closed in the meantime and can't be changed */
  | { kind: "ended" }
  | Exclude<FundraiserAnswer, { kind: "sent" }>
> {
  try {
    const { body } = await request(`/fundraisers/manage/${token}`, 15_000, {
      method: "PATCH",
      body: change,
    });
    return {
      kind: "saved",
      fundraiser: shaped("/fundraisers/manage", parseManaged(body)),
    };
  } catch (error) {
    if (error instanceof ApiError && error.status === 409)
      return { kind: "ended" };
    return refusal(error);
  }
}
