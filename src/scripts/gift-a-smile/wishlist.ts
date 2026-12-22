/**
 * The wishlist (src/components/gift-a-smile/WishJar.astro): draws the jar and the hand from the store, pulls Wishes
 * out and puts them back, and follows pi-dash's status so granted Wishes leave the jar while the page is open.
 * The markup's [data-ga] elements are its slots. Everything is rendered from the store on every change, and focus is
 * put back on the control the donor was using (data-key), so the keyboard never loses its place.
 */
import { esc } from "../../lib/escape";
import {
  API,
  type CampaignStatus,
  MAX_WISHES,
  type Status,
} from "../../lib/gift-a-smile/api";
import { ART, BLANK_NOTES, jarNotes } from "../../lib/gift-a-smile/art";
import type { View } from "../../lib/gift-a-smile/load";
import {
  childLine,
  fillIn as fill,
  inr,
  lowerFirst,
  plural,
  withArticle,
} from "../../lib/gift-a-smile/text";
import { on } from "../dom";
import { onPress, play } from "../sound";
import {
  cardReady,
  initCheckout,
  isBusy,
  recoverBasket,
  renderCheckout,
  reportLost,
} from "./checkout";
import {
  bump,
  flyNote,
  noteLeaves,
  noteReturns,
  popJar,
  unfold,
} from "./jar-motion";
import { followStatus } from "./live";
import { initSheet, renderSheet } from "./sheet";
import {
  COUNTS,
  type JarWish,
  apply,
  draw,
  inJar,
  page,
  picked,
  putBack,
  room,
  state,
  total,
  wishes,
} from "./store";

const slot = <T extends HTMLElement = HTMLElement>(name: string) =>
  document.querySelector<T>(`[data-ga="${name}"]`);
const text = (name: string, value: string) => {
  const el = slot(name);
  if (el && el.textContent !== value) el.textContent = value;
};
/** what each slot was last given, so an unchanged slot keeps its elements (and their focus and animations) */
const written = new Map<string, string>();
const html = (name: string, value: string) => {
  if (written.get(name) === value) return;
  const el = slot(name);
  if (el) el.innerHTML = value;
  written.set(name, value);
};
const show = (name: string, visible: boolean) => {
  const el = slot(name);
  if (el) el.hidden = !visible;
};

/** how many granted wishes the list shows; "Show more" adds a page */
const GRANTED_PAGE = 12;
let grantedShown = GRANTED_PAGE;
/** letters whose note is still flying: hidden until it lands */
const flying = new Set<string>();
/** the progress counter, from the last status */
let counts = { total: wishes.length, funded: 0 };
let ticker = "";
let notice = "";

/** "a badminton set for a 7-year-old from Bellandur, Bengaluru" */
const forChild = (w: JarWish) => {
  const child = childLine(w);
  return `${withArticle(w.item.name)} for ${lowerFirst(child)}`;
};
const list = (items: string[]) =>
  new Intl.ListFormat("en-IN", { type: "conjunction" }).format(items);

function renderJar(s: NonNullable<typeof page>["strings"], free: number) {
  const notes = slot("jar")?.querySelector(".ga-notes");
  if (notes && notes.childElementCount !== Math.ceil(free / 9))
    notes.innerHTML = jarNotes(free);
  show("tag", state.known);
  const count = slot("count");
  if (count && count.textContent !== String(free)) {
    if (count.textContent) bump(slot("tag"));
    count.textContent = String(free);
  }
  text("count-label", free === 1 ? s.inside.one : s.inside.many);
  text(
    "launch-count",
    state.known ? `${free} ${free === 1 ? s.inside.one : s.inside.many}` : ""
  );
}

function renderDraws(s: NonNullable<typeof page>["strings"]) {
  const ofKind = inJar().filter(
    (w) => !state.filter || w.item === state.filter
  ).length;
  const can = state.known && !state.paused;
  const jar = slot<HTMLButtonElement>("jar");
  if (jar) jar.disabled = !(can && ofKind > 0 && room() > 0);
  // the most one draw can pull out: what is left of the hand, and of the jar for the chosen kind
  const most = Math.min(room(), Math.max(ofKind, 1));
  html(
    "counts",
    COUNTS.map(
      (n) =>
        `<button type="button" class="ga-count" data-count="${n}" data-key="count-${n}" aria-pressed="${n === state.count}"${can && n <= most ? "" : " disabled"}>${n}</button>`
    ).join("")
  );
  let out: string;
  if (room() === 0) out = `<p class="ga-full">${esc(s.full)}</p>`;
  else if (state.known && ofKind === 0)
    out = `<p class="ga-full">${esc(
      state.filter
        ? fill(s.noneOfKind, { item: lowerFirst(state.filter.name) })
        : s.emptyJar
    )}</p>`;
  else {
    const n = Math.min(state.count, most);
    const label = plural(n, state.picked.length ? s.drawMore : s.drawFirst);
    out = `<button type="button" class="pi-btn pi-btn--sky pi-btn--lg" data-draw="${n}" data-key="draw-main"${can ? "" : " disabled"}>${esc(label)}</button>`;
  }
  html("draws", out);

  const chip = (index: number, label: string, on: boolean, art = "") =>
    `<li><button type="button" class="ga-chip" data-item="${index}" data-key="chip-${index}" aria-pressed="${on}">${art}<span>${esc(label)}</span></button></li>`;
  html(
    "chips",
    chip(-1, s.filterAny, !state.filter) +
      (page?.items ?? [])
        .map((item, i) =>
          chip(i, item.name, state.filter === item, ART[item.art])
        )
        .join("")
  );
}

const TILTS = [-2, 1.5, -1, 2, -1.5, 1, -2, 2, -1, 1.5];
function renderHand(s: NonNullable<typeof page>["strings"]) {
  const hand = picked();
  const n = hand.length;
  text("hand-h", n ? plural(n, s.hand, { total: inr(total()) }) : s.handEmpty);
  html(
    "slots",
    Array.from(
      { length: MAX_WISHES },
      (_, i) =>
        `<li class="${i < n ? "is-on" : ""}${[2, 4, 9].includes(i) ? " is-mark" : ""}"></li>`
    ).join("")
  );
  const left = (to: number) => to - n;
  text(
    "nudge",
    n === 0
      ? s.nudge0
      : n < 3
        ? plural(left(3), s.nudgeToThree)
        : n < 5
          ? plural(left(5), s.nudgeToFive)
          : n < MAX_WISHES
            ? plural(left(MAX_WISHES), s.nudgeToTen)
            : s.nudgeFull
  );
  const letters = hand.map((w, i) => {
    const item = withArticle(w.item.name);
    return `<li class="ga-letter${flying.has(w.id) ? " is-new" : ""}" data-wish="${w.id}" style="--r:${TILTS[i % TILTS.length]}deg">
      <span class="ga-letter-art">${ART[w.item.art]}</span>
      <div class="ga-letter-text">
        <p class="ga-letter-line ga-script">${esc(childLine(w))} ${esc(s.wishesFor)} <b>${esc(item)}</b>.</p>
        <p class="ga-letter-note">${esc(w.item.note)}</p>
      </div>
      <span class="ga-stamp">${inr(w.item.price)}</span>
      <button type="button" class="ga-back" data-back="${w.id}" data-key="back-${w.id}" aria-label="${esc(fill(s.putBackLabel, { item }))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
    </li>`;
  });
  const can = state.known && !state.paused && room() > 0 && inJar().length > 0;
  html(
    "read",
    n
      ? letters.join("") +
          (can
            ? `<li class="ga-more-li"><button type="button" class="ga-more" data-draw="1" data-key="one-more"><span aria-hidden="true">+</span>${esc(s.oneMore)}</button></li>`
            : "")
      : `<li class="ga-empty"><div><p class="ga-script">${esc(s.emptyTitle)}</p><p>${esc(s.emptyLine)}</p></div>${BLANK_NOTES}</li>`
  );
  show("next", n > 0);
  show("back-all", n > 1);
  text("total", inr(total()));
  const noticeEl = slot("notice");
  if (noticeEl && noticeEl.textContent !== notice) {
    noticeEl.textContent = notice;
    noticeEl.hidden = !notice;
  }
}

function renderGranted(s: NonNullable<typeof page>["strings"]) {
  text(
    "progress",
    state.known
      ? fill(s.progress, {
          funded: counts.funded.toLocaleString("en-IN"),
          total: counts.total.toLocaleString("en-IN"),
        })
      : ""
  );
  const bagCount = slot("granted-n");
  if (
    bagCount &&
    state.known &&
    bagCount.textContent !== String(counts.funded)
  ) {
    if (bagCount.textContent) bump(bagCount);
    bagCount.textContent = String(counts.funded);
  }
  const bar = slot("bar");
  if (bar)
    bar.style.width = `${counts.total ? (counts.funded / counts.total) * 100 : 0}%`;
  const granted = wishes.filter((w) => state.funded.has(w.id));
  html(
    "granted",
    granted
      .slice(0, grantedShown)
      .map(
        (w) =>
          `<li><span class="ga-granted-art">${ART[w.item.art]}</span><span>${esc(childLine(w))} ${esc(s.wishedFor)} ${esc(withArticle(w.item.name))}.</span><span class="ga-granted-stamp">${esc(s.grantedStamp)}</span></li>`
      )
      .join("")
  );
  show("granted-empty", state.known && granted.length === 0);
  show("more", granted.length > grantedShown);
  show("less", grantedShown > GRANTED_PAGE && granted.length > GRANTED_PAGE);
}

function renderBasket(s: NonNullable<typeof page>["strings"]) {
  const n = state.picked.length;
  show(
    "basket",
    n > 0 && state.view === "open" && state.step === "browse" && !nextInView
  );
  const line = plural(n, s.basket, { total: inr(total()) });
  if (slot("basket-line")?.textContent !== line) {
    text("basket-line", line);
    bump(slot("basket"));
  }
}

function setView(view: View) {
  state.view = view;
  const main = document.querySelector<HTMLElement>("[data-ga-view]");
  if (main) main.dataset.gaView = view;
  for (const el of document.querySelectorAll<HTMLElement>("[data-when]"))
    el.hidden = !el.dataset.when?.split(" ").includes(view);
}

function render() {
  if (!page) return;
  const s = page.strings;
  const active = document.activeElement as HTMLElement | null;
  const key = active?.dataset.key;
  renderJar(s, inJar().length);
  renderDraws(s);
  renderHand(s);
  renderGranted(s);
  renderBasket(s);
  renderCheckout();
  renderSheet();
  show("paused", state.paused);
  text("ticker", ticker);
  // a control that was re-drawn keeps the focus; one that is gone (a letter put back) hands it to the hand's heading
  if (key && !active?.isConnected)
    (
      document.querySelector<HTMLElement>(
        `[data-key="${key}"]:not(:disabled)`
      ) ?? slot("hand-h")
    )?.focus({ preventScroll: true });
}

/** the next block (total and Pay) is on screen, so the floating basket bar would only repeat it */
let nextInView = false;

function pull(count: number) {
  const jar = slot("jar");
  if (!page || !jar || state.paused || !state.known) return;
  const drawn = draw(count);
  if (!drawn.length) return render();
  const s = page.strings;
  notice = "";
  ticker = "";
  text(
    "say",
    plural(drawn.length, s.drew, { list: list(drawn.map(forChild)) })
  );
  // on a phone the hand is below the jar: bring the new letters into view
  const reveal = () => {
    if (innerWidth < 900)
      slot("read")?.scrollIntoView({
        behavior: on() ? "smooth" : "auto",
        block: "nearest",
      });
  };
  if (!on()) {
    play("unfold", 0.2);
    render();
    return reveal();
  }
  for (const w of drawn) flying.add(w.id);
  popJar(jar, drawn.length);
  render();
  drawn.forEach((w, i) => {
    const card = document.querySelector<HTMLElement>(`[data-wish="${w.id}"]`);
    const land = () => {
      flying.delete(w.id);
      const now = document.querySelector<HTMLElement>(`[data-wish="${w.id}"]`);
      if (!now) return;
      now.classList.remove("is-new");
      unfold(now);
      play("unfold");
    };
    if (card) flyNote(jar, card, i).then(land, land);
    else land();
  });
  reveal();
}

const viewFor = (status: CampaignStatus): View => {
  if (status === "open") return "open";
  if (status === "draft") return "before";
  // the results are written by the next build; until then the page says every wish is covered
  return state.view === "results" ? "results" : "closed";
};

function onStatus(status: Status) {
  if (!page) return;
  const s = page.strings;
  const { granted, lost } = apply(status);
  counts = status.counts;
  const view = viewFor(status.status);
  // a wishlist that closes while this donor is paying, or reading their ending, closes for them afterwards
  const settling = view === "closed" && (state.locked || state.step === "done");
  if (view !== state.view && !settling) setView(view);
  if (lost.length)
    notice = plural(lost.length, s.lost, { list: list(lost.map(forChild)) });
  if (state.step === "checkout") reportLost(lost);
  void recoverBasket();
  const first = granted[0];
  if (first) {
    ticker = fill(s.granted, {
      item: withArticle(first.item.name),
      place: first.neighbourhood,
    });
    const jar = slot("jar");
    if (jar) noteLeaves(jar);
  }
  render();
}

function init() {
  const built = page;
  if (!built || !slot("jar")) return;
  // the jar shakes as a wish is drawn (each letter unfolds as it lands, in pull), a wish put back folds, a kind of
  // gift or a count notches
  onPress(document.documentElement, (t) => {
    const el = t.closest<HTMLButtonElement>(
      "[data-draw],[data-back],[data-ga='back-all'],[data-item],[data-count]"
    );
    if (!el || el.disabled || state.paused) return null;
    if (el.dataset.draw) return "shake";
    return el.dataset.back || el.dataset.ga ? "fold" : "notch";
  });
  document.addEventListener("click", (event) => {
    const target = (event.target as HTMLElement).closest<HTMLElement>(
      "[data-draw],[data-back],[data-item],[data-count],[data-ga='back-all'],[data-ga='more'],[data-ga='less']"
    );
    if (!target) return;
    const { draw, back, item, count } = target.dataset;
    if (draw) return pull(Number(draw));
    if (back || target.dataset.ga === "back-all") {
      const ids = back ? [back] : [...state.picked];
      const letters = ids.map((id) =>
        document.querySelector(`[data-wish="${id}"]`)?.getBoundingClientRect()
      );
      for (const id of ids) putBack(id);
      notice = "";
      text(
        "say",
        back ? built.strings.putBackDone : built.strings.putAllBackDone
      );
      render();
      const jar = slot("jar");
      if (jar)
        for (const letter of letters) if (letter) noteReturns(letter, jar);
      return;
    } else if (item) state.filter = built.items[Number(item)] ?? null;
    else if (count) state.count = Number(count);
    else if (target.dataset.ga === "less") {
      // back to the first page: bring the list's top back into view, and the focus to "Show more"
      grantedShown = GRANTED_PAGE;
      render();
      const list = slot("granted");
      if (list && list.getBoundingClientRect().top < 0)
        list.scrollIntoView({ block: "start" });
      slot("more")?.focus({ preventScroll: true });
      return;
    } else grantedShown += GRANTED_PAGE * 2;
    render();
  });
  const next = slot("next");
  if (next)
    new IntersectionObserver(([entry]) => {
      nextInView = Boolean(entry?.isIntersecting);
      renderBasket(built.strings);
    }).observe(next);
  const check = API
    ? followStatus(
        onStatus,
        () => {
          state.paused = true;
          render();
        },
        // a closed Campaign does not change again while the page is open: the results arrive with the next build
        () => state.view === "closed" || state.view === "results"
      )
    : () => undefined;
  initCheckout({
    render,
    recheck: () => void check(),
    setView,
    notify: (message) => {
      notice = message;
    },
    describe: (lost) => list(lost.map(forChild)),
  });
  initSheet({
    render,
    recheck: () => void check(),
    busy: isBusy,
    cardReady,
    strings: built.strings,
  });
  render();
}

init();
