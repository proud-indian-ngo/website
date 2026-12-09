/**
 * The two outside services the checkout needs, each loaded only when the donor reaches it:
 *   Cloudflare Turnstile   a token that pi-dash checks before it holds Wishes
 *   Razorpay Checkout      Standard Checkout for the order pi-dash created
 * An order is opened at most once: after it is paid, dismissed or timed out, the next Pay starts a new Basket and a
 * new order, so Checkout can never be opened for an order that is already paid.
 * Against the local mock (an http://127.0.0.1 or localhost API) both scripts come from the mock's stand-ins instead,
 * so development and the QA script never touch the real services.
 */
import { API, type Order, type PaymentProof } from "../../lib/gift-a-smile/api";

const mockOrigin =
  API && /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(`${API}/`)
    ? new URL(API).origin
    : null;
const TURNSTILE_JS = mockOrigin
  ? `${mockOrigin}/stand-in/turnstile.js`
  : "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
const RAZORPAY_JS = mockOrigin
  ? `${mockOrigin}/stand-in/checkout.js`
  : "https://checkout.razorpay.com/v1/checkout.js";

interface Turnstile {
  render(
    el: HTMLElement,
    options: {
      sitekey: string;
      action: string;
      appearance: "interaction-only";
      callback: (token: string) => void;
      "expired-callback": () => void;
      "error-callback": () => void;
    }
  ): string;
  reset(widget: string): void;
}
interface RazorpayOptions {
  key: string;
  order_id: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  prefill: { name: string; email: string; contact: string };
  /** seconds */
  timeout: number;
  theme: { color: string };
  handler: (proof: PaymentProof) => void;
  modal: { ondismiss: () => void; confirm_close: boolean };
}
interface RazorpayCheckout {
  open(): void;
  close(): void;
}
declare global {
  interface Window {
    turnstile?: Turnstile;
    Razorpay?: new (options: RazorpayOptions) => RazorpayCheckout;
  }
}

const scripts = new Map<string, Promise<void>>();
/** adds a script once; a failed load can be tried again */
function load(src: string) {
  let pending = scripts.get(src);
  if (!pending) {
    pending = new Promise<void>((resolve, reject) => {
      const el = document.createElement("script");
      el.src = src;
      el.async = true;
      el.addEventListener("load", () => resolve());
      el.addEventListener("error", () => {
        el.remove();
        scripts.delete(src);
        reject(new Error(`${src} did not load`));
      });
      document.head.append(el);
    });
    scripts.set(src, pending);
  }
  return pending;
}

// ---------- Turnstile
let widget: string | undefined;
let token: string | null = null;
let failed = false;
let waiting: ((token: string | null) => void)[] = [];
const settle = (value: string | null) => {
  token = value;
  for (const resolve of waiting) resolve(value);
  waiting = [];
};

/** Puts the widget in `el`. It only shows itself when it needs the visitor to do something. */
export async function mountTurnstile(el: HTMLElement, sitekey: string) {
  if (widget !== undefined) return;
  await load(TURNSTILE_JS);
  if (widget !== undefined || !window.turnstile) return;
  widget = window.turnstile.render(el, {
    sitekey,
    action: "gift-a-smile",
    appearance: "interaction-only",
    callback: (value) => {
      failed = false;
      settle(value);
    },
    "expired-callback": () => (token = null),
    "error-callback": () => {
      failed = true;
      settle(null);
    },
  });
}

/** The current token, or the next one; null when Turnstile failed or took longer than half a minute. */
export function turnstileToken(): Promise<string | null> {
  if (token) return Promise.resolve(token);
  if (failed || widget === undefined) return Promise.resolve(null);
  return new Promise((resolve) => {
    waiting.push(resolve);
    setTimeout(() => resolve(null), 30_000);
  });
}

/** A token is good for one request: ask for the next. */
export function resetTurnstile() {
  token = null;
  failed = false;
  if (widget !== undefined) window.turnstile?.reset(widget);
}

// ---------- Razorpay
export type PaymentResult =
  | { kind: "paid"; proof: PaymentProof }
  /** closed by the donor, or by Razorpay after a failure they gave up on */
  | { kind: "dismissed" }
  | { kind: "timeout" };

/** Opens Standard Checkout for `order` and resolves once: paid, dismissed or timed out. A failed attempt inside
 *  Checkout is Razorpay's to show; the donor can retry there, and it only counts once they close it. */
export async function payOrder(
  order: Order,
  donor: { name: string; email: string; phone: string },
  description: string
): Promise<PaymentResult> {
  await load(RAZORPAY_JS);
  const Razorpay = window.Razorpay;
  if (!Razorpay) throw new Error("Razorpay Checkout did not load");
  return new Promise((resolve) => {
    let done = false;
    let timer = 0;
    const finish = (result: PaymentResult) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      resolve(result);
    };
    const checkout = new Razorpay({
      key: order.keyId,
      order_id: order.orderId,
      amount: order.amount,
      currency: order.currency,
      name: "Proud Indian",
      description,
      prefill: { name: donor.name, email: donor.email, contact: donor.phone },
      timeout: order.checkoutTimeoutSeconds,
      theme: {
        color: getComputedStyle(document.documentElement)
          .getPropertyValue("--color-ink")
          .trim(),
      },
      handler: (proof) => finish({ kind: "paid", proof }),
      modal: {
        ondismiss: () => finish({ kind: "dismissed" }),
        confirm_close: true,
      },
    });
    // Razorpay closes Checkout itself at the timeout; this is the backstop if a paused tab kept it open
    timer = window.setTimeout(
      () => {
        if (done) return;
        checkout.close();
        finish({ kind: "timeout" });
      },
      (order.checkoutTimeoutSeconds + 20) * 1000
    );
    checkout.open();
  });
}
