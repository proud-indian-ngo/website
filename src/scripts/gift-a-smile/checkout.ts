/**
 * The checkout (src/components/gift-a-smile/Checkout.astro): the card's message and sign-off, the basket, the donor's
 * details, and the payment. Picking a Wish reserves nothing; pi-dash holds the Wishes when POST /baskets answers with
 * an order, and Razorpay Checkout opens once for that order. A payment confirms the Basket. Checkout closing is not
 * proof that nothing was paid (a donor can approve in a UPI app and close it), so pi-dash is asked what the Basket
 * became before it is released, and the page never says "nothing was charged" on its own word. The Basket's id is
 * kept for the tab, so a reload or a tab the phone put away mid-payment still learns how it ended. While a payment
 * is being started the store is locked, so a status update can't take a Wish out of a basket on its way to pi-dash.
 */
import { esc } from "../../lib/escape";
import {
  type BasketRequest,
  type BasketState,
  type Order,
  confirmBasket,
  createBasket,
  getBasket,
  releaseBasket,
} from "../../lib/gift-a-smile/api";
import { ART } from "../../lib/gift-a-smile/art";
import type { View } from "../../lib/gift-a-smile/load";
import {
  childLine,
  fillIn as fill,
  inr,
  lowerFirst,
  plural,
} from "../../lib/gift-a-smile/text";
import { onPress } from "../sound";
import { showEnding } from "./ending";
import {
  EMAIL,
  field as fieldOf,
  phone,
  setError as setErrorOf,
  showErrors as showErrorsOf,
  value as valueOf,
} from "./fields";
import { PAID, fundraiserSlug } from "./fundraiser-context";
import {
  mountTurnstile,
  payOrder,
  resetTurnstile,
  turnstileToken,
} from "./pay";
import { revealFields, underlay } from "./sheet";
import {
  type JarWish,
  page,
  picked,
  putBack,
  released,
  state,
  total,
  wishesOf,
} from "./store";

/** what the wishlist script lends the checkout */
export interface Host {
  render(): void;
  /** ask pi-dash for the status now */
  recheck(): void;
  setView(view: View): void;
  /** a notice above the hand, for when the donor is sent back to the jar */
  notify(message: string): void;
  /** "a badminton set for a 7-year-old from Bellandur, Bengaluru and ..." */
  describe(wishes: JarWish[]): string;
}

const co = page?.checkout;
const slot = <T extends HTMLElement = HTMLElement>(name: string) =>
  document.querySelector<T>(`[data-ga="${name}"]`);
const form = slot<HTMLFormElement>("form");
const field = (name: string) => fieldOf(form, name);
const value = (name: string) => valueOf(form, name);
const setError = (name: string, message: string) =>
  setErrorOf(form, name, message);
const showErrors = (fields: Record<string, string>) => {
  // on a phone the field may be on the other step of the checkout
  revealFields(Object.keys(fields));
  return showErrorsOf(form, fields, co?.strings.errors ?? {});
};

let host: Host | undefined;
/** a payment is being started, paid or confirmed */
let busy = false;
let busyLine = "";
let problem = "";
/** an order exists and the page doesn't know yet how it ended: leaving now would lose the answer */
let paying = false;
/** Wishes that get their own message, and what it says */
const own = new Map<string, string>();
let lines = "";

/** The Basket this tab last started and hasn't seen the end of. Only its id is kept, and only for the tab. */
const KEPT = "ga-basket";
function keep(basketId: string | null) {
  try {
    if (basketId) sessionStorage.setItem(KEPT, basketId);
    else sessionStorage.removeItem(KEPT);
  } catch {
    // no storage (a private window): the page then can't recover a payment after a reload, and nothing else changes
  }
}
function kept() {
  try {
    return sessionStorage.getItem(KEPT);
  } catch {
    return null;
  }
}
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const signKind = () =>
  (form?.querySelector<HTMLInputElement>('[name="signOff.kind"]:checked')
    ?.value ?? "first_name") as BasketRequest["signOff"]["kind"];
const wants80g = () =>
  Boolean(form?.querySelector<HTMLInputElement>('[name="wants80g"]')?.checked);

/** a payment is being started, paid or confirmed */
export const isBusy = () => busy || paying;

/** Phones, before the details step: the card's own fields are right, or they are marked. */
export function cardReady() {
  setError("signOff.text", "");
  const bad = invalidFields().filter((name) => name.startsWith("signOff"));
  return !showErrors(Object.fromEntries(bad.map((name) => [name, ""])));
}

/** the request's fields that are wrong, in the order they appear on the page */
function invalidFields(): string[] {
  const bad: string[] = [];
  const need = (name: string, ok: boolean) => {
    if (!ok) bad.push(name);
  };
  if (signKind() === "custom")
    need("signOff.text", value("signOff.text").length > 0);
  need("donor.name", value("donor.name").length >= 2);
  need("donor.email", EMAIL.test(value("donor.email")));
  need("donor.phone", phone(value("donor.phone")) !== null);
  if (wants80g()) {
    need(
      "receipt.pan",
      /^[A-Z]{5}\d{4}[A-Z]$/.test(value("receipt.pan").toUpperCase())
    );
    for (const part of ["line1", "city", "state"])
      need(
        `receipt.address.${part}`,
        value(`receipt.address.${part}`).length > 0
      );
    need(
      "receipt.address.pincode",
      /^[1-9]\d{5}$/.test(value("receipt.address.pincode"))
    );
  }
  need(
    "noticeVersion",
    Boolean((field("noticeVersion") as HTMLInputElement | null)?.checked)
  );
  return bad;
}

function request(token: string, clientKey: string): BasketRequest {
  const message = value("message");
  const messages: Record<string, string> = {};
  for (const w of picked()) {
    const words = own.get(w.id)?.trim();
    if (words && words !== message) messages[w.id] = words;
  }
  const kind = signKind();
  const line2 = value("receipt.address.line2");
  return {
    wishes: [...state.picked],
    donor: {
      name: value("donor.name"),
      email: value("donor.email"),
      phone: phone(value("donor.phone")) ?? "",
    },
    receipt: wants80g()
      ? {
          pan: value("receipt.pan").toUpperCase(),
          address: {
            line1: value("receipt.address.line1"),
            ...(line2 ? { line2 } : {}),
            city: value("receipt.address.city"),
            state: value("receipt.address.state"),
            pincode: value("receipt.address.pincode"),
          },
        }
      : null,
    message: message || null,
    messages,
    signOff:
      kind === "custom" ? { kind, text: value("signOff.text") } : { kind },
    fundraiser: fundraiserSlug
      ? {
          slug: fundraiserSlug,
          showAs:
            form?.querySelector<HTMLInputElement>(
              '[name="fundraiser.showAs"]:checked'
            )?.value === "friend"
              ? "friend"
              : "first_name",
        }
      : null,
    whatsappOptIn: Boolean(
      form?.querySelector<HTMLInputElement>('[name="whatsappOptIn"]')?.checked
    ),
    noticeVersion: co?.noticeVersion ?? "",
    turnstileToken: token,
    clientKey,
  };
}

function say(message: string) {
  problem = message;
  host?.render();
  if (!message) return;
  const el = slot("problem");
  el?.focus({ preventScroll: true });
  el?.scrollIntoView({ block: "center", behavior: "auto" });
}

function go(step: typeof state.step, focus: string) {
  state.step = step;
  host?.render();
  const el = slot(focus);
  el?.focus({ preventScroll: true });
  el?.scrollIntoView({ block: "start", behavior: "auto" });
}

/** Wishes someone else took while the donor was in the checkout: name them and show the new total, or send the
 *  donor back to the jar when none are left. */
export function reportLost(lost: JarWish[]) {
  if (!co || !host || !lost.length) return;
  for (const w of lost) {
    putBack(w.id);
    own.delete(w.id);
  }
  if (state.picked.length)
    return say(
      plural(lost.length, co.strings.lost, {
        list: host.describe(lost),
        total: inr(total()),
      })
    );
  problem = "";
  host.notify(co.strings.lostAll);
  go("browse", "hand-h");
}

function finish(
  funded: JarWish[],
  note: string,
  receipt: boolean,
  heading?: string
) {
  const ending = slot("ending");
  if (!co || !ending) return;
  for (const w of picked()) putBack(w.id);
  own.clear();
  paying = false;
  busy = false;
  busyLine = "";
  problem = "";
  state.locked = false;
  showEnding(ending, co.strings, { funded, heading, note, receipt });
  go("done", "ending");
  host?.recheck();
  document.dispatchEvent(new CustomEvent(PAID));
}

/** pi-dash may still be waiting for Razorpay: ask a few times before giving up on this page (never on the payment) */
async function settled(
  ask: () => Promise<BasketState>
): Promise<BasketState | null> {
  for (let attempt = 0; attempt < 8; attempt++) {
    if (attempt) await wait(2500);
    try {
      const answer = await ask();
      if (answer.status !== "pending") return answer;
    } catch {
      // try again: the payment exists, only the answer is missing
    }
  }
  return null;
}

/** Shows what a paid Basket became. The status decides; the lists say which Wishes. */
function conclude(answer: BasketState, paidFor: JarWish[]) {
  if (!co || !host) return;
  // a Basket recovered after a reload that pi-dash names no Wishes for
  if (!paidFor.length) return finish([], co.strings.recovered, false);
  // a Wish pi-dash doesn't name as refunded was funded
  const refunded =
    answer.status === "paid"
      ? []
      : paidFor.filter((w) => answer.refunded.includes(w.id));
  const funded = paidFor.filter((w) => !refunded.includes(w));
  const sum = (of: JarWish[]) => of.reduce((n, w) => n + w.item.price, 0);
  if (answer.status === "refunded" || !funded.length)
    return finish(
      [],
      fill(co.strings.refunded, { amount: inr(sum(paidFor)) }),
      false,
      co.strings.refundedHeading
    );
  finish(
    funded,
    answer.status === "partly_refunded" && refunded.length
      ? plural(refunded.length, co.strings.partly, {
          list: host.describe(refunded),
          amount: inr(sum(refunded)),
        })
      : "",
    answer.receipt
  );
}

/** A payment exists, or may: wait for pi-dash to say what the Basket became. `paymentId` is known when Checkout
 *  reported the payment itself; without it pi-dash saw a payment Checkout never told the page about. */
async function afterPayment(
  order: Order,
  ask: () => Promise<BasketState>,
  paymentId?: string
) {
  if (!co || !host) return;
  busyLine = co.strings.confirming;
  host.render();
  const paidFor = picked();
  const answer = await settled(ask);
  // the id stays kept: a reload later can still show how it ended
  if (!answer)
    return paymentId
      ? finish(
          [],
          fill(co.strings.unconfirmed, { email: co.email, id: paymentId }),
          false
        )
      : finish(
          [],
          fill(co.strings.unsettled, { email: co.email }),
          false,
          co.strings.waitingHeading
        );
  // the attempt pi-dash saw came to nothing
  if (answer.status === "open" || answer.status === "expired")
    return letGo(order, co.strings.dismissed);
  keep(null);
  conclude(answer, paidFor);
}

/** stop being busy, with something to tell the donor */
function stop(message: string) {
  busy = false;
  busyLine = "";
  state.locked = false;
  say(message);
  host?.recheck();
}

/** Frees the Holds and returns the donor to the form. The Wishes are freed before the next status is read, and that
 *  status may still be a few seconds old, so the store is told not to believe it about these Wishes. */
async function letGo(order: Order, message: string) {
  const ids = [...state.picked];
  await releaseBasket(order.basketId);
  released(ids);
  keep(null);
  paying = false;
  stop(message);
}

/** After Checkout closed: has pi-dash seen a payment on this Basket? Asked three times over a few seconds, because
 *  a UPI approval reaches pi-dash a moment after the donor sees it. */
async function glance(basketId: string) {
  let last: BasketState["status"] | null = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) await wait(1500);
    try {
      last = (await getBasket(basketId)).status;
      if (last !== "open") return last;
    } catch {
      // ask again
    }
  }
  return last;
}

async function pay() {
  if (!co || !host || busy || !state.picked.length) return;
  const s = co.strings;
  for (const name of Object.keys(s.errors)) setError(name, "");
  problem = "";
  if (showErrors(Object.fromEntries(invalidFields().map((name) => [name, ""]))))
    return host.render();
  busy = true;
  state.locked = true;
  busyLine = s.checking;
  host.render();
  // usually mounted since the donor opened the form; a slow or failed script is waited for, or tried again, here
  const widget = slot("turnstile");
  try {
    if (widget) await mountTurnstile(widget, co.turnstileKey);
  } catch {
    return stop(s.robot);
  }
  // one key for this press: if the answer is lost and the request repeated, pi-dash returns the same Basket
  const clientKey = crypto.randomUUID();
  let body: BasketRequest;
  let answer: Awaited<ReturnType<typeof createBasket>>;
  for (let attempt = 0; ; attempt++) {
    const token = await turnstileToken();
    if (!token) {
      resetTurnstile();
      return stop(s.robot);
    }
    busyLine = s.starting;
    host.render();
    body = request(token, clientKey);
    try {
      answer = await createBasket(body);
      // a token is spent once pi-dash has seen it
      resetTurnstile();
      break;
    } catch {
      resetTurnstile();
      // no usable answer: the Wishes may be held all the same, so ask once more for the same Basket
      if (attempt) return stop(s.failed);
    }
  }
  if (answer.kind === "busy") return stop(s.busy);
  if (answer.kind === "down") return stop(s.paymentDown);
  if (answer.kind === "invalid") {
    stop(s.invalid);
    showErrors(answer.fields);
    return;
  }
  if (answer.kind === "closed") {
    for (const w of picked()) putBack(w.id);
    stop("");
    const note = slot("closed-note");
    if (note) {
      note.textContent = s.closed;
      note.hidden = false;
    }
    state.step = "browse";
    host.setView("closed");
    host.render();
    document.getElementById("closed")?.scrollIntoView({ block: "start" });
    return;
  }
  if (answer.kind === "unavailable") {
    const taken = answer.unavailable;
    const lost = picked().filter((w) => taken.includes(w.id));
    if (!lost.length) return stop(s.failed);
    stop("");
    return reportLost(lost);
  }
  const { order } = answer;
  paying = true;
  keep(order.basketId);
  // the order must be for exactly what the page showed
  if (order.amount !== total() * 100) return letGo(order, s.failed);
  const opened = Date.now();
  let result: Awaited<ReturnType<typeof payOrder>>;
  // Checkout draws under the phone's sheet: the sheet steps aside while it is open
  underlay(true);
  try {
    result = await payOrder(
      order,
      body.donor,
      plural(body.wishes.length, s.description)
    );
  } catch {
    return letGo(order, s.failed);
  } finally {
    underlay(false);
  }
  if (result.kind === "paid") {
    const { proof } = result;
    return afterPayment(
      order,
      async () => {
        try {
          return await confirmBasket(order.basketId, proof);
        } catch {
          // confirm refused or didn't answer: what pi-dash holds for the Basket still decides. "open" only means it
          // hasn't heard of this payment yet, so that is asked again, never taken as "not paid"
          const seen = await getBasket(order.basketId);
          if (seen.status === "open") throw new Error("not settled yet");
          return seen;
        }
      },
      proof.razorpay_payment_id
    );
  }
  // Checkout closed without reporting a payment, which is not the same as no payment: ask pi-dash before releasing
  busyLine = s.looking;
  host.render();
  const seen = await glance(order.basketId);
  if (seen && seen !== "open" && seen !== "expired")
    return afterPayment(order, () => getBasket(order.basketId));
  const ranOut = Date.now() - opened >= order.checkoutTimeoutSeconds * 1000;
  await letGo(order, ranOut ? s.timedOut : s.dismissed);
}

let misses = 0;
/** A Basket this tab started and never saw the end of (a reload, Back, a tab the phone put away while the donor was
 *  in a UPI app). Asked on load and with every status: a paid one shows its ending, an expired one is forgotten, and
 *  an open or pending one is asked about again, since a payment may still land on it. */
export async function recoverBasket() {
  const basketId = kept();
  if (!basketId || busy || state.step === "done") return;
  let answer: BasketState;
  try {
    answer = await getBasket(basketId);
  } catch {
    // pi-dash doesn't know it, or can't be reached: a few tries, then let it go
    if (++misses >= 3) keep(null);
    return;
  }
  if (busy || kept() !== basketId) return;
  if (answer.status === "open" || answer.status === "pending") return;
  keep(null);
  if (answer.status === "expired") return;
  // whatever the donor has picked since stays in their hand, less the Wishes that payment covered
  const settledIds = [...answer.funded, ...answer.refunded];
  const hand = state.picked.filter((id) => !settledIds.includes(id));
  conclude(answer, wishesOf(settledIds));
  state.picked = hand;
  host?.render();
}

function firstName() {
  return value("donor.name").split(/\s+/)[0] ?? "";
}

/** the card on the left follows the form */
function renderCard() {
  if (!co) return;
  const message = value("message");
  const card = slot("card-msg");
  if (card) {
    card.textContent = message || co.sample;
    card.classList.toggle("is-sample", !message);
  }
  const kind = signKind();
  const from = slot("card-from");
  if (from)
    from.textContent =
      kind === "friend"
        ? co.strings.friend
        : kind === "custom"
          ? value("signOff.text") || co.strings.friend
          : firstName() || co.strings.firstName;
  const left = slot("left");
  if (left)
    left.textContent = fill(co.strings.left, {
      n: 200 - (field("message")?.value.length ?? 0),
    });
  const signText = slot("sign-text");
  if (signText) signText.hidden = kind !== "custom";
  const receipt = slot("receipt");
  if (receipt) receipt.hidden = !wants80g();
}

/** Called by the wishlist's render: shows the step the donor is on and fills the checkout's slots. */
export function renderCheckout() {
  if (!co) return;
  const s = co.strings;
  const hand = picked();
  const n = hand.length;
  const amount = inr(total());
  // an emptied basket has nothing to check out
  if (state.step === "checkout" && !n && !busy) state.step = "browse";
  // the jar and its heading give way to the checkout and the ending
  for (const name of ["jar-head", "pack"]) {
    const el = slot(name);
    if (el) el.hidden = state.step !== "browse";
  }
  const checkout = slot("checkout");
  if (checkout) checkout.hidden = state.step !== "checkout";
  const ending = slot("ending");
  if (ending) ending.hidden = state.step !== "done";
  const goButton = slot("go");
  if (goButton) goButton.textContent = plural(n, s.go, { total: amount });
  if (state.step !== "checkout") return;

  const next = hand
    .map((w) => {
      const child = childLine(w);
      const open = own.has(w.id);
      return `<li data-line="${w.id}"><span class="ga-line-art">${ART[w.item.art]}</span>
          <span class="ga-line-text"><b>${esc(w.item.name)}</b> ${esc(child)}</span>
          <span class="ga-line-price">${inr(w.item.price)}</span>
          <span class="ga-line-acts">
            <button type="button" class="ga-link" data-own="${w.id}" data-key="own-${w.id}" aria-expanded="${open}">${esc(open ? s.ownSame : s.ownOpen)}</button>
            <button type="button" class="ga-link" data-remove="${w.id}" data-key="remove-${w.id}" aria-label="${esc(`${s.remove}: ${w.item.name}, ${child}`)}">${esc(s.remove)}</button>
          </span>${
            open
              ? `<span class="ga-field ga-line-own"><label for="ga-own-${w.id}">${esc(fill(s.ownLabel, { child: lowerFirst(child) }))}</label><textarea id="ga-own-${w.id}" data-own-text="${w.id}" data-key="own-text-${w.id}" maxlength="200" rows="2"></textarea></span>`
              : ""
          }</li>`;
    })
    .join("");
  if (next !== lines) {
    lines = next;
    const el = slot("lines");
    if (el) {
      el.innerHTML = next;
      for (const area of el.querySelectorAll<HTMLTextAreaElement>(
        "[data-own-text]"
      ))
        area.value = own.get(area.dataset.ownText!) ?? "";
    }
  }
  const total_ = slot("co-total");
  if (total_) total_.textContent = amount;
  const payButton = slot<HTMLButtonElement>("pay");
  if (payButton) {
    payButton.textContent = fill(s.pay, { total: amount });
    payButton.disabled = busy;
  }
  for (const el of form?.querySelectorAll<HTMLButtonElement>(
    "[data-own],[data-remove],[data-ga='back']"
  ) ?? [])
    el.disabled = busy;
  const busyEl = slot("busy");
  if (busyEl && busyEl.textContent !== busyLine) busyEl.textContent = busyLine;
  const problemEl = slot("problem");
  if (problemEl && problemEl.textContent !== problem) {
    problemEl.textContent = problem;
    problemEl.hidden = !problem;
  }
  renderCard();
}

export function initCheckout(lent: Host) {
  if (!co || !form) return;
  host = lent;
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    void pay();
  });
  form.addEventListener("input", (event) => {
    const target = event.target as HTMLInputElement | HTMLTextAreaElement;
    const wish = target.dataset.ownText;
    if (wish) own.set(wish, target.value);
    else if (target.name) setError(target.name, "");
    renderCard();
  });
  // on to the card and back, a wish's own message switched on and off, a wish taken out of the basket
  onPress(document.documentElement, (t) => {
    const el = t.closest<HTMLButtonElement>(
      "[data-ga='go'],[data-ga='back'],[data-ga='again'],[data-own],[data-remove]"
    );
    if (!el || el.disabled || busy) return null;
    const { ga, own: ownId } = el.dataset;
    if (ga === "go") return "advance";
    if (ga) return "retreat";
    if (ownId) return own.has(ownId) ? "unclasp" : "clasp";
    return "fold";
  });
  document.addEventListener("click", (event) => {
    const target = (event.target as HTMLElement).closest<HTMLElement>(
      "[data-ga='go'],[data-ga='back'],[data-ga='again'],[data-own],[data-remove]"
    );
    if (!target || busy) return;
    const { ga, own: ownId, remove } = target.dataset;
    if (ga === "go") {
      const turnstile = slot("turnstile");
      // the widget starts its check now, so the token is usually ready before the form is filled in
      if (turnstile)
        mountTurnstile(turnstile, co.turnstileKey).catch(() => undefined);
      return go("checkout", "checkout-h");
    }
    if (ga === "back") {
      problem = "";
      return go("browse", "hand-h");
    }
    if (ga === "again") {
      go("browse", "hand-h");
      // a status that arrived during the ending (the wishlist closing) was held back: read it now
      return host?.recheck();
    }
    if (ownId) {
      if (own.has(ownId)) own.delete(ownId);
      else own.set(ownId, value("message"));
      host?.render();
      if (own.has(ownId)) document.getElementById(`ga-own-${ownId}`)?.focus();
      return;
    }
    if (remove) {
      putBack(remove);
      own.delete(remove);
      problem = "";
      host?.render();
    }
  });
  // Leaving mid-payment releases nothing: the donor may be approving in a UPI app, and the Hold lapses by itself.
  // The browser asks before a reload or Back throws the payment's answer away.
  addEventListener("beforeunload", (event) => {
    if (paying) event.preventDefault();
  });
  // in-app browsers (Instagram, Facebook and the like) often can't open Razorpay Checkout: say so, don't block
  const inApp = slot("in-app");
  if (
    inApp &&
    /FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger|LinkedInApp|Snapchat|Twitter|; wv\)/.test(
      navigator.userAgent
    )
  )
    inApp.hidden = false;
  void recoverBasket();
}
