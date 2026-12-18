/**
 * A Fundraiser's page (src/components/gift-a-smile/FundraiserHead.astro): asks pi-dash for the Fundraiser named in
 * the address and fills the page's top with it, again after a payment made here and every minute while the page is
 * visible. The wishlist beneath only shows while the Fundraiser is live (the page's CSS reads data-ga-fundraiser).
 * A Fundraiser that ends while this donor is paying, or reading their ending, ends for them once they move on: the
 * payment form and the ending are part of that wishlist.
 */
import { type Fundraiser, getFundraiser } from "../../lib/gift-a-smile/api";
import type { FundraiserStrings } from "../../lib/gift-a-smile/page-state";
import { fillIn as fill, plural } from "../../lib/gift-a-smile/text";
import { PAID, fundraiserSlug } from "./fundraiser-context";
import { state as jar } from "./store";
import { whoHtml } from "./who";

type State = "loading" | "live" | "closed" | "missing" | "down";
const main = document.querySelector<HTMLElement>("[data-ga-fundraiser]");
const slot = <T extends HTMLElement = HTMLElement>(name: string) =>
  document.querySelector<T>(`[data-fr="${name}"]`);
const text = (name: string, value: string) => {
  const el = slot(name);
  if (el && el.textContent !== value) el.textContent = value;
};
let shown: Fundraiser | null = null;

function setState(state: State) {
  if (main) main.dataset.gaFundraiser = state;
  for (const el of document.querySelectorAll<HTMLElement>("[data-fr-when]")) {
    // an element can also belong to a view of the wishlist (data-when): the wishlist script hides it then
    const inView =
      !el.dataset.when ||
      el.dataset.when.split(" ").includes(main?.dataset.gaView ?? "");
    el.hidden = !(el.dataset.frWhen?.split(" ").includes(state) && inView);
  }
}

function show(s: FundraiserStrings, f: Fundraiser) {
  shown = f;
  document.title = fill(s.docTitle, { title: f.title });
  text("title", f.title);
  text("story", f.story);
  text("progress", plural(f.goal, s.progress, { n: f.funded, goal: f.goal }));
  const bar = slot("bar");
  if (bar) bar.style.width = `${Math.min(100, (f.funded / f.goal) * 100)}%`;
  text(
    "state",
    f.status === "closed"
      ? f.funded
        ? plural(f.funded, s.ended)
        : s.endedNone
      : f.funded >= f.goal
        ? s.goalMet
        : s.how
  );
  text(
    "company-name",
    f.company ? fill(s.company, { name: f.company.name }) : ""
  );
  const logo = slot<HTMLImageElement>("logo");
  if (logo && f.company?.logoUrl && logo.src !== f.company.logoUrl) {
    logo.src = f.company.logoUrl;
    logo.hidden = false;
  }
  const who = slot("who");
  if (who) who.innerHTML = whoHtml(f.contributors, s.contributor);
  text("nobody", f.status === "live" ? s.nobody : "");
  const settling =
    main?.dataset.gaFundraiser === "live" &&
    (jar.locked || jar.step === "done");
  setState(settling ? "live" : f.status);
  const company = slot("company");
  if (company) company.hidden = !f.company;
  const nobody = slot("nobody");
  if (nobody) nobody.hidden = f.contributors.length > 0 || f.status !== "live";
}

function init() {
  const raw = document.getElementById("ga-fr-state")?.textContent;
  if (!main || !raw) return;
  const s = JSON.parse(raw) as FundraiserStrings;
  const fail = (title: string, line: string, state: State) => {
    text("title", title);
    text("story", line);
    setState(state);
  };
  let busy = false;
  const load = async () => {
    if (busy || !fundraiserSlug) return;
    busy = true;
    try {
      const f = await getFundraiser(fundraiserSlug);
      if (f) show(s, f);
      else fail(s.missingTitle, s.missing, "missing");
    } catch {
      // what is already on the page stays; only a first load that fails says so
      if (!shown) fail(s.downTitle, s.down, "down");
    }
    busy = false;
  };
  if (!fundraiserSlug) return fail(s.missingTitle, s.missing, "missing");
  void load();
  document.addEventListener(PAID, () => void load());
  // the donor leaves their ending: an end that was held back for them applies now
  document.addEventListener("click", (event) => {
    if ((event.target as HTMLElement).closest('[data-ga="again"]')) void load();
  });
  setInterval(() => {
    if (!document.hidden) void load();
  }, 60_000);
  // the wishlist script switches views (the wishlist closes): the buttons that belong to both follow
  new MutationObserver(() => {
    if (main.dataset.gaFundraiser) setState(main.dataset.gaFundraiser as State);
  }).observe(main, { attributes: true, attributeFilter: ["data-ga-view"] });
}

init();
