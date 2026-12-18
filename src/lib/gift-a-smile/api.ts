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
