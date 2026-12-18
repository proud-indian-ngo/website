/**
 * Phones: the wishlist as a full-screen sheet. The jar, the checkout and the ending sit in a <dialog> that is open
 * and part of the page on wider screens; on a phone it opens as a modal from the launcher, the hero's button or the
 * basket bar, with a title bar (back, the step's name, close) and each step's action fixed at the bottom. The checkout
 * is two steps there: the card and the wishes, then the donor's details and Pay.
 *
 * Each step forward adds a history entry, so the phone's Back goes back a step instead of leaving the page; close
 * goes back past all of them. While a payment is being started or paid, Back stays where it is. Razorpay Checkout
 * draws under the top layer, so the sheet leaves it while Checkout is open.
 */
import { onPress } from "../sound";
import { state } from "./store";

type Part = "card" | "details";
type Entry = { ga: "pick" | Part; depth: number };

/** the page's phone breakpoint (--breakpoint-tab in the design tokens) */
const PHONE = matchMedia("(width < 701px)");
const slot = <T extends HTMLElement = HTMLElement>(name: string) =>
  document.querySelector<T>(`[data-ga="${name}"]`);
const sheet = slot<HTMLDialogElement>("sheet");

export interface SheetHost {
  render(): void;
  /** ask pi-dash for the status now */
  recheck(): void;
  /** a payment is being started, paid or confirmed: the sheet stays where it is */
  busy(): boolean;
  /** the card step's fields are filled in right (shows what isn't) */
  cardReady(): boolean;
  strings: {
    sheetPick: string;
    sheetCard: string;
    sheetDetails: string;
    sheetDone: string;
  };
}

let host: SheetHost | undefined;
let part: Part = "card";
let shownStep = state.step;
let shownPart: Part = part;

const modal = () => Boolean(sheet?.matches(":modal"));
const entry = () => history.state as Entry | null;
const depth = () => entry()?.depth ?? 0;
function push(ga: Entry["ga"]) {
  history.pushState({ ga, depth: depth() + 1 } satisfies Entry, "");
}

function toTop() {
  if (!sheet) return;
  sheet.scrollTop = 0;
  slot("sheet-title")?.focus({ preventScroll: true });
}

function open() {
  if (!sheet || !PHONE.matches || modal() || state.view !== "open") return;
  sheet.close();
  sheet.showModal();
  if (state.step === "done") state.step = "browse";
  push("pick");
  host?.render();
  toTop();
}

/** back to the page: the sheet is hidden, a checkout gives way to the jar, an ending is over */
function hide() {
  if (!sheet) return;
  if (modal()) {
    sheet.close();
    sheet.show();
  }
  if (state.step === "done") {
    state.step = "browse";
    host?.recheck();
  } else if (state.step === "checkout") state.step = "browse";
  host?.render();
  slot("launch-go")?.focus({ preventScroll: true });
}

/** close from any step: the history entries the sheet added go too */
function close() {
  if (host?.busy()) return;
  const d = depth();
  if (d > 0) history.go(-d);
  else hide();
}

function back() {
  if (host?.busy()) return;
  if (state.step === "browse" || state.step === "done") return close();
  if (depth() > 1) return history.back();
  if (part === "details") part = "card";
  else state.step = "browse";
  host?.render();
}

/** Back, forward or close, as the browser's history says */
function onHistory() {
  if (!sheet || !modal()) return;
  const at = entry();
  // mid-payment: undo the step back
  if (host?.busy()) {
    if (at) history.pushState({ ...at, depth: at.depth + 1 }, "");
    else push(state.step === "checkout" ? part : "pick");
    return;
  }
  if (!at) return hide();
  if (state.step === "done") return close();
  if (at.ga === "pick") {
    if (state.step === "checkout") state.step = "browse";
  } else if (state.step === "checkout") part = at.ga;
  shownStep = state.step;
  shownPart = part;
  host?.render();
  toTop();
}

/** Called by the wishlist's render: the step's title, the back button, which half of the checkout shows. */
export function renderSheet() {
  if (!sheet || !host) return;
  const s = host.strings;
  const checkout = state.step === "checkout";
  sheet.dataset.part = checkout ? part : "";
  const title = slot("sheet-title");
  const name =
    state.step === "done"
      ? s.sheetDone
      : checkout
        ? part === "card"
          ? s.sheetCard
          : s.sheetDetails
        : s.sheetPick;
  if (title && title.textContent !== name) title.textContent = name;
  const backButton = slot("sheet-back");
  if (backButton) backButton.toggleAttribute("data-off", !checkout);
  for (const button of [backButton, slot<HTMLButtonElement>("sheet-close")])
    if (button instanceof HTMLButtonElement) button.disabled = host.busy();
  if (!modal()) {
    shownStep = state.step;
    return;
  }
  // a step the page moved to by itself (Sign the cards, the jar again after the wishes were taken) starts at its top
  if (state.step !== shownStep || part !== shownPart) {
    if (state.step === "checkout" && shownStep === "browse") {
      part = "card";
      sheet.dataset.part = part;
      push("card");
    }
    shownStep = state.step;
    shownPart = part;
    requestAnimationFrame(toTop);
  }
}

/** pi-dash or the form found a field wrong: show the step it is on */
export function revealFields(names: string[]) {
  if (!names.length || !modal() || state.step !== "checkout") return;
  const onCard = names.some((n) => /^(message|messages|signOff)\b/.test(n));
  const want: Part = onCard ? "card" : "details";
  if (want !== part) {
    part = want;
    shownPart = part;
    if (want === "details") push("details");
    host?.render();
  }
}

/** Razorpay Checkout draws under the top layer: step out of it while Checkout is open */
export function underlay(paying: boolean) {
  if (!sheet || !PHONE.matches) return;
  if (paying && modal()) {
    sheet.close();
    sheet.show();
    sheet.classList.add("is-under");
  } else if (!paying && sheet.classList.contains("is-under")) {
    sheet.classList.remove("is-under");
    sheet.close();
    sheet.showModal();
  }
}

export function initSheet(lent: SheetHost) {
  if (!sheet) return;
  host = lent;
  // as the phone menu sounds: the sheet pops open and flicks shut; its steps advance and go back
  onPress(document.documentElement, (t) => {
    const el = t.closest<HTMLElement>(
      "[data-ga='launch-go'],[data-ga='basket-go'],a[href='#wishes'],[data-ga='sheet-close'],[data-ga='sheet-back'],[data-ga='to-details']"
    );
    if (!el || host?.busy()) return null;
    const ga = el.dataset.ga;
    if (ga === "sheet-close") return "flick";
    if (ga === "sheet-back") return "retreat";
    if (ga === "to-details") return host?.cardReady() ? "advance" : null;
    return PHONE.matches && state.view === "open" && !modal()
      ? "popover"
      : null;
  });
  document.addEventListener("click", (event) => {
    const target = (event.target as HTMLElement).closest<HTMLElement>(
      "[data-ga='launch-go'],[data-ga='basket-go'],a[href='#wishes'],[data-ga='sheet-close'],[data-ga='sheet-back'],[data-ga='to-details']"
    );
    if (!target) return;
    const ga = target.dataset.ga;
    if (ga === "sheet-close") return close();
    if (ga === "sheet-back") return back();
    if (ga === "to-details") {
      if (!host?.cardReady()) return;
      part = "details";
      shownPart = part;
      push("details");
      host.render();
      return toTop();
    }
    // the launcher, the basket bar and the hero's button open the sheet on a phone; elsewhere they scroll the page
    if (!PHONE.matches || state.view !== "open") return;
    event.preventDefault();
    open();
  });
  addEventListener("popstate", onHistory);
  // Escape, or Android's Back where the browser gives it to the dialog: one step back, never past a payment
  sheet.addEventListener("cancel", (event) => {
    event.preventDefault();
    back();
  });
  // the browser closed the sheet itself (this script only ever switches it between modal and in-page, and the event
  // comes later, so an open sheet is one of those switches): tidy up as close would
  sheet.addEventListener("close", () => {
    if (sheet.open) return;
    const d = depth();
    hide();
    if (d > 0) history.go(-d);
  });
  // turned to a wider screen: the sheet goes back into the page
  PHONE.addEventListener("change", () => {
    if (!PHONE.matches && modal()) {
      const d = depth();
      sheet.close();
      sheet.show();
      if (d > 0) history.go(-d);
      host?.render();
    }
  });
}
