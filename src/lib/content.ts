import type { MarkdownHeading } from "astro";
import { getCollection, getEntry } from "astro:content";

const missing = (name: string) => new Error(`Missing src/content/${name}.yaml`);

export async function getSite() {
  const entry = await getEntry("site", "site");
  if (!entry) throw missing("site");
  return entry.data;
}
export async function getCopy() {
  const entry = await getEntry("copy", "copy");
  if (!entry) throw missing("copy");
  return entry.data;
}
export async function getVolunteerPage() {
  const entry = await getEntry("volunteer", "volunteer");
  if (!entry) throw missing("volunteer");
  return entry.data;
}
/** /csr/, the page for companies (src/content/csr.yaml) */
export async function getCsrPage() {
  const entry = await getEntry("csr", "csr");
  if (!entry) throw missing("csr");
  return entry.data;
}
/** /gift-a-smile/, the campaign page and its wishlist (src/content/gift-a-smile.yaml) */
export async function getGiftASmile() {
  const entry = await getEntry("giftASmile", "gift-a-smile");
  if (!entry) throw missing("gift-a-smile");
  return entry.data;
}
/** The share card for a page (src/content/og.yaml), or undefined for the default brand card. */
export async function getShareCard(page: string) {
  const entry = await getEntry("og", "og");
  if (!entry) throw missing("og");
  const card = entry.data[page];
  if (!card) throw new Error(`No share card "${page}" in src/content/og.yaml`);
  return card;
}
export async function getKalakriti() {
  const entry = await getEntry("kalakriti", "kalakriti");
  if (!entry) throw missing("kalakriti");
  return entry.data;
}

export async function getProgrammes() {
  return (await getCollection("programmes"))
    .map((e) => e.data)
    .toSorted((a, b) => a.order - b.order);
}
/** newest first: by financial year (reports) or issue month (disclosures); the collection itself comes back in id order */
export async function getReports() {
  const when = (d: { year?: string; date?: string }) => d.year ?? d.date ?? "";
  return (await getCollection("reports"))
    .map((e) => ({ id: e.id, ...e.data }))
    .toSorted((a, b) => when(b).localeCompare(when(a)));
}
/** A programme's page (/education/, /nutrition/, /community/): its copy (programme-pages/<slug>.yaml) and its home
 *  band (the programmes/*.yaml entry whose `page.slug` it is). */
export async function getProgrammePage(slug: string) {
  const [entry, programmes] = await Promise.all([
    getEntry("programmePages", slug),
    getProgrammes(),
  ]);
  if (!entry)
    throw new Error(`Missing src/content/programme-pages/${slug}.yaml`);
  const band = programmes.find(
    (p) => p.kind === "band" && p.page.slug === slug
  );
  if (band?.kind !== "band")
    throw new Error(`No programme band has page.slug ${slug}`);
  return { page: entry.data, band, slug: band.page.slug };
}

/** The annual report for a financial year ("2025-26"), with its label ("2025–26"); a missing one fails the build. */
export async function annualReport(year: string) {
  const report = (await getReports()).find(
    (r) => r.kind === "annual" && r.year === year
  );
  if (!report) throw new Error(`No annual report for ${year} in reports.yaml`);
  return { url: report.url, label: year.replace("-", "–") };
}

/** in partners.yaml order */
export async function getKalakritiPage() {
  const entry = await getEntry("kalakritiPage", "kalakriti-page");
  if (!entry) throw missing("kalakriti-page");
  return entry.data;
}

export async function getSafeguarding() {
  const entry = await getEntry("safeguarding", "safeguarding");
  if (!entry) throw missing("safeguarding");
  return entry.data;
}

export async function getPartners() {
  const entry = await getEntry("partners", "partners");
  if (!entry) throw missing("partners");
  return entry.data.items;
}
export async function getTrustees() {
  return (await getCollection("trustees")).map((e) => ({
    id: e.id,
    ...e.data,
  }));
}

/** The volunteer guide's "Pick how you help." cards (volunteer.yaml → do.cards), each with its programme's verb,
 *  name, line, chips (Kalakriti: its events) and polaroid. */
export async function getGuideCards() {
  const [{ do: d }, programmes, kala] = await Promise.all([
    getVolunteerPage(),
    getProgrammes(),
    getKalakriti(),
  ]);
  return d.cards.map((c) => {
    const p = programmes.find((x) => x.anchor === c.programme);
    if (!p)
      throw new Error(`volunteer.yaml do.cards: no programme ${c.programme}`);
    const band = p.kind === "band" ? p : null;
    const photo = band ? band.polaroids[c.photo] : kala.line.photos[c.photo];
    if (!photo)
      throw new Error(
        `volunteer.yaml do.cards: ${c.programme} has no photo ${c.photo}`
      );
    return {
      ...c,
      kind: p.kind,
      num: p.num,
      name: p.name,
      verb: p.verb,
      line: band ? band.line : kala.tickets.note,
      chips: band ? band.chips : kala.edition.events,
      photo,
    };
  });
}

type Site = Awaited<ReturnType<typeof getSite>>;

/** "No. 224, …, KR Puram, Bengaluru 560016": one of site.yaml → contacts.addresses on one line */
export const postalAddress = (a: Site["contacts"]["addresses"][number]) =>
  `${a.street}, ${a.locality}${a.postalCode ? ` ${a.postalCode}` : ""}`;

/** Values the copy can reference as {placeholders}, so facts are written once in site.yaml. */
export function facts(site: Site): Record<string, string> {
  return {
    ...site.registrations,
    ...Object.fromEntries(
      Object.entries(site.stats).map(([k, v]) => [k, String(v)])
    ),
    city: site.city,
    foundedLong: site.founded.long,
    foundedShort: site.founded.short,
  };
}

/** Replace {placeholders} with site facts. Unknown names fail the build. */
export function fill(text: string, values: Record<string, string>): string {
  return text.replace(/\{(\w+)\}/g, (_, k: string) => {
    const v = values[k];
    if (v === undefined)
      throw new Error(`Unknown placeholder {${k}} in "${text}"`);
    return v;
  });
}

/** "2023-24" -> "23–24" (the document cover label) */
export const shortYear = (year: string) =>
  `${year.slice(2, 4)}–${year.slice(5, 7)}`;

/** A Markdown page (src/content/<id>.md): front matter, its Markdown, rendered HTML and its headings. */
async function getDoc(id: string) {
  const entry = await getEntry("docs", id);
  if (!entry) throw new Error(`Missing src/content/${id}.md`);
  return {
    id,
    ...entry.data,
    body: entry.body ?? "",
    html: entry.rendered?.html ?? "",
    headings: (entry.rendered?.metadata?.headings ?? []) as MarkdownHeading[],
  };
}

export type Doc = Awaited<ReturnType<typeof getDoc>>;

/** Every Markdown page, by file name. */
export async function getDocs() {
  const ids = (await getCollection("docs")).map((e) => e.id).sort();
  return Promise.all(ids.map(getDoc));
}

/** getStaticPaths for /<doc>/ and its index.md: one path per Markdown page, the page as `doc` */
export const docPaths = async () =>
  (await getDocs()).map((doc) => ({ params: { doc: doc.id }, props: { doc } }));
