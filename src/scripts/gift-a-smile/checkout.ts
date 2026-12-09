/**
 * The checkout (src/components/gift-a-smile/Checkout.astro): the card's message and sign-off, the basket, the donor's
 * details, and the payment. Picking a Wish reserves nothing; pi-dash holds the Wishes when POST /baskets answers with
 * an order, Razorpay Checkout opens once for that order, and whatever ends it either confirms the Basket (paid) or
 * releases it (dismissed, timed out). While a payment is being started the store is locked, so a status update can't
 * take a Wish out of a basket that is on its way to pi-dash.
 */
import { esc } from "../../lib/escape";
import {
  type BasketRequest,
  type Confirmation,
  type Order,
  type PaymentProof,
  confirmBasket,
  createBasket,
  releaseBasket,
} from "../../lib/gift-a-smile/api";
import { ART } from "../../lib/gift-a-smile/art";
import type { View } from "../../lib/gift-a-smile/load";
import {
  childLine,
  fill,
  inr,
  lowerFirst,
  plural,
} from "../../lib/gift-a-smile/text";
import { showEnding } from "./ending";
import {
  mountTurnstile,
  payOrder,
  resetTurnstile,
  turnstileToken,
} from "./pay";
import { type JarWish, page, picked, putBack, state, total } from "./store";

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
const field = (name: string) =>
  form?.querySelector<HTMLInputElement | HTMLTextAreaElement>(
    `[name="${name}"]`
  ) ?? null;
const value = (name: string) => field(name)?.value.trim() ?? "";
const errorOf = (name: string) =>
  document.getElementById(`ga-f-${name.replaceAll(".", "-")}-err`);

let host: Host | undefined;
/** a payment is being started, paid or confirmed */
let busy = false;
let busyLine = "";
let problem = "";
/** the Basket whose Wishes pi-dash is holding and that isn't paid: released if the donor leaves */
let unpaid: string | null = null;
/** Wishes that get their own message, and what it says */
const own = new Map<string, string>();
let lines = "";

const PHONE = /^[6-9]\d{9}$/;
/** "+91 98450 12345", "098450 12345" and "9845012345" are all the same mobile number */
function phone(raw: string) {
  let digits = raw.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return PHONE.test(digits) ? `+91${digits}` : null;
}

const signKind = () =>
  (form?.querySelector<HTMLInputElement>('[name="signOff.kind"]:checked')
    ?.value ?? "first_name") as BasketRequest["signOff"]["kind"];
const wants80g = () =>
  Boolean(form?.querySelector<HTMLInputElement>('[name="wants80g"]')?.checked);

/** the request's fields that are wrong, in the order they appear on the page */
function invalidFields(): string[] {
  const bad: string[] = [];
  const need = (name: string, ok: boolean) => {
    if (!ok) bad.push(name);
  };
  if (signKind() === "custom")
    need("signOff.text", value("signOff.text").length > 0);
  need("donor.name", value("donor.name").length >= 2);
  need(
    "donor.email",
    /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value("donor.email"))
  );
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

function setError(name: string, message: string) {
  const input = field(name);
  const error = errorOf(name);
  if (message) input?.setAttribute("aria-invalid", "true");
  else input?.removeAttribute("aria-invalid");
  if (error) {
    error.textContent = message;
    error.hidden = !message;
  }
}

/** marks the fields, moves to the first one, and says whether there were any */
function showErrors(fields: Record<string, string>) {
  if (!co) return false;
  const names = Object.keys(fields);
  for (const name of names)
    setError(
      name,
      (co.strings.errors as Record<string, string>)[name] ?? fields[name] ?? ""
    );
  const first = names.map(field).find((el) => el !== null);
  first?.focus();
  return names.length > 0;
}

function request(token: string): BasketRequest {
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
    fundraiser: null,
    noticeVersion: co?.noticeVersion ?? "",
    turnstileToken: token,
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

function finish(funded: JarWish[], note: string, receipt: boolean) {
  const ending = slot("ending");
  if (!co || !ending) return;
  for (const w of picked()) putBack(w.id);
  own.clear();
  unpaid = null;
  busy = false;
  problem = "";
  state.locked = false;
  showEnding(ending, co.strings, { funded, note, receipt });
  go("done", "ending");
  host?.recheck();
}

/** pi-dash may still be waiting for Razorpay: ask a few times before giving up on this page (never on the payment) */
async function confirmed(
  basketId: string,
  proof: PaymentProof
): Promise<Confirmation | null> {
  for (let attempt = 0; attempt < 8; attempt++) {
    if (attempt) await new Promise((resolve) => setTimeout(resolve, 2500));
    try {
      const answer = await confirmBasket(basketId, proof);
      if (answer.status !== "pending") return answer;
    } catch {
      // try again: the payment exists, only the answer is missing
    }
  }
  return null;
}

async function afterPayment(order: Order, proof: PaymentProof) {
  if (!co || !host) return;
  // paid: from here nothing may release the Basket or open Checkout for this order again
  unpaid = null;
  busyLine = co.strings.confirming;
  host.render();
  const paidFor = picked();
  const amount = total();
  const answer = await confirmed(order.basketId, proof);
  if (!answer)
    return finish(
      [],
      fill(co.strings.unconfirmed, {
        email: co.email,
        id: proof.razorpay_payment_id,
      }),
      false
    );
  // the status decides; the lists say which Wishes. A Wish pi-dash doesn't name as refunded was funded
  const refunded =
    answer.status === "paid"
      ? []
      : paidFor.filter((w) => answer.refunded.includes(w.id));
  const funded = paidFor.filter((w) => !refunded.includes(w));
  if (answer.status === "refunded" || !funded.length)
    return finish(
      [],
      fill(co.strings.refunded, { amount: inr(amount) }),
      false
    );
  const back = refunded.reduce((sum, w) => sum + w.item.price, 0);
  finish(
    funded,
    answer.status === "partly_refunded" && refunded.length
      ? plural(refunded.length, co.strings.partly, {
          list: host.describe(refunded),
          amount: inr(back),
        })
      : "",
    answer.receipt
  );
}

/** stop being busy, with something to tell the donor */
function stop(message: string) {
  busy = false;
  busyLine = "";
  state.locked = false;
  say(message);
  host?.recheck();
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
  const token = await turnstileToken();
  if (!token) {
    resetTurnstile();
    return stop(s.robot);
  }
  busyLine = s.starting;
  host.render();
  const body = request(token);
  let answer: Awaited<ReturnType<typeof createBasket>>;
  try {
    answer = await createBasket(body);
  } catch {
    resetTurnstile();
    return stop(s.failed);
  }
  // a token is spent once pi-dash has seen it
  resetTurnstile();
  if (answer.kind === "busy") return stop(s.busy);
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
    const lost = picked().filter((w) => answer.unavailable.includes(w.id));
    if (!lost.length) return stop(s.failed);
    stop("");
    return reportLost(lost);
  }
  const { order } = answer;
  unpaid = order.basketId;
  // the Holds are freed before the next status is read, or it would report the donor's own Wishes as taken
  const giveUp = async (message: string) => {
    await releaseBasket(order.basketId);
    unpaid = null;
    stop(message);
  };
  // the order must be for exactly what the page showed
  if (order.amount !== total() * 100) return giveUp(s.failed);
  let result: Awaited<ReturnType<typeof payOrder>>;
  try {
    result = await payOrder(
      order,
      body.donor,
      plural(body.wishes.length, s.description)
    );
  } catch {
    return giveUp(s.failed);
  }
  if (result.kind === "paid") return afterPayment(order, result.proof);
  await giveUp(result.kind === "timeout" ? s.timedOut : s.dismissed);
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
    if (ga === "again") return go("browse", "hand-h");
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
  // a donor who leaves with Checkout open frees the Wishes at once instead of after the Hold runs out
  addEventListener("pagehide", () => {
    if (unpaid) releaseBasket(unpaid);
  });
}
