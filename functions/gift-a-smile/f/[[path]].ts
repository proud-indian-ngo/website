/**
 * Fundraiser pages (Cloudflare Pages Function for /gift-a-smile/f/*). Fundraisers are created after the site is
 * built, so every /gift-a-smile/f/<slug>/ is answered with the one static page at /gift-a-smile/f/, whose script
 * reads the slug from the address. Link previews don't run scripts, so this also asks pi-dash for the Fundraiser and
 * writes its title and progress into the page's title and share tags: wishes against the goal, never an amount.
 * pi-dash's address comes from the page itself (<meta name="ga-api">, set at build), so the Function needs no
 * variables of its own. If pi-dash is slow or down the page goes out as built; an unknown slug gets it with a 404.
 * What pi-dash said is kept in Cloudflare's cache for a minute, so a shared link that many people open asks pi-dash
 * once a minute, not once a view; the page's own script still shows the live count. Always noindex.
 */
interface Context {
  request: Request;
  env: { ASSETS: { fetch: (input: URL | Request) => Promise<Response> } };
  next: () => Promise<Response>;
  waitUntil: (work: Promise<unknown>) => void;
  params: { path?: string | string[] };
}
declare const caches: { default: Cache };
interface Preview {
  title: string;
  story: string;
  goal: number;
  funded: number;
}

const SLUG = /^[a-z0-9][a-z0-9-]{0,63}$/;
const PAGE = "/gift-a-smile/f/";

/** what pi-dash said about a slug in the last minute; `{ found: null }` is a remembered "unknown" */
async function remembered(key: string) {
  try {
    const hit = await caches.default.match(key);
    return hit ? ((await hit.json()) as { found: Preview | null }) : undefined;
  } catch {
    return undefined;
  }
}
async function remember(key: string, found: Preview | null) {
  try {
    await caches.default.put(
      key,
      Response.json({ found }, { headers: { "cache-control": "max-age=60" } })
    );
  } catch {
    // no cache here (a preview address): every view asks pi-dash, as before
  }
}

/** the Fundraiser, null when pi-dash doesn't know it, undefined when pi-dash didn't answer in time or properly */
async function lookUp(
  api: string,
  slug: string
): Promise<Preview | null | undefined> {
  try {
    const res = await fetch(`${api}/fundraisers/${slug}`, {
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(1500),
    });
    if (res.status === 404) return null;
    if (!res.ok) return undefined;
    const f = (await res.json()) as Partial<Preview> | null;
    return f &&
      typeof f.title === "string" &&
      typeof f.story === "string" &&
      typeof f.goal === "number" &&
      typeof f.funded === "number"
      ? { title: f.title, story: f.story, goal: f.goal, funded: f.funded }
      : undefined;
  } catch {
    return undefined;
  }
}

const clip = (text: string, max: number) => {
  const flat = text.replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max - 1).trimEnd()}…` : flat;
};

export async function onRequest({
  request,
  env,
  next,
  waitUntil,
  params,
}: Context) {
  const parts = [params.path ?? []].flat();
  const slug = parts[0] ?? "";
  const reads = request.method === "GET" || request.method === "HEAD";
  if (!reads || parts.length !== 1 || !SLUG.test(slug)) return next();

  const page = await env.ASSETS.fetch(new URL(PAGE, request.url));
  if (!page.ok) return page;
  const html = await page.text();
  const api = /<meta name="ga-api" content="(https?:\/\/[^"]+)"/.exec(
    html
  )?.[1];
  let found: Preview | null | undefined;
  if (api) {
    const key = `${api}/fundraisers/${slug}`;
    const kept = await remembered(key);
    found = kept ? kept.found : await lookUp(api, slug);
    // an answer that didn't come is not remembered: the next view asks again
    if (!kept && found !== undefined) waitUntil(remember(key, found));
  }

  const headers = new Headers(page.headers);
  headers.set("X-Robots-Tag", "noindex");
  headers.set("Cache-Control", "public, max-age=0, must-revalidate");
  headers.delete("Content-Length");
  headers.delete("ETag");
  const out = new Response(html, {
    status: found === null ? 404 : 200,
    headers,
  });
  if (!found) return out;

  const title = `${clip(found.title, 70)} · Gift a Smile | Proud Indian`;
  const wishes = found.goal === 1 ? "wish" : "wishes";
  const description = clip(
    `${found.funded} of ${found.goal} ${wishes} granted. ${found.story}`,
    200
  );
  const content = (value: string) => ({
    element(el: { setAttribute(name: string, value: string): void }) {
      el.setAttribute("content", value);
    },
  });
  return new HTMLRewriter()
    .on("title", {
      element(el) {
        el.setInnerContent(title);
      },
    })
    .on('meta[property="og:title"], meta[name="twitter:title"]', content(title))
    .on(
      'meta[name="description"], meta[property="og:description"], meta[name="twitter:description"]',
      content(description)
    )
    .transform(out);
}
