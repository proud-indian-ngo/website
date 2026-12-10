/**
 * The two outside services the checkout needs, each loaded only when the donor reaches it:
 *   Cloudflare Turnstile   a token that pi-dash checks before it holds Wishes
 *   Razorpay Checkout      Standard Checkout for the order pi-dash created
 * An order is opened at most once: after it is paid or closed, the next Pay starts a new Basket and a new order, so
 * Checkout can never be opened for an order that is already paid.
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

/** Puts the widget in `el`. It only shows itself when it needs the visitor to do something. Rejects when the script
 *  did not load within 20 seconds; calling it again tries again. */
export async function mountTurnstile(el: HTMLElement, sitekey: string) {
  if (widget !== undefined) return;
  await Promise.race([
    load(TURNSTILE_JS),
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error("Turnstile took too long")), 20_000)
    ),
  ]);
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
  /** closed by the donor, or by Razorpay when its time ran out. This is not proof that nothing was paid: a donor
   *  can approve in a UPI app and close Checkout before it hears, so the caller asks pi-dash. */
  | { kind: "dismissed" };

/** Opens Standard Checkout for `order` and resolves once, when Razorpay says it was paid or closed. A failed attempt
 *  inside Checkout is Razorpay's to show; the donor can retry there, and it only counts once they close it. Nothing
 *  here ends Checkout on a timer of the page's own: that would drop a payment that lands a moment later. */
export async function payOrder(
  order: Order,
  donor: { name: string; email: string; phone: string },
  description: string
): Promise<PaymentResult> {
  await load(RAZORPAY_JS);
  const Razorpay = window.Razorpay;
  if (!Razorpay) throw new Error("Razorpay Checkout did not load");
  return new Promise((resolve) => {
    new Razorpay({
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
      handler: (proof) => resolve({ kind: "paid", proof }),
      modal: {
        ondismiss: () => resolve({ kind: "dismissed" }),
        confirm_close: true,
      },
    }).open();
  });
}
