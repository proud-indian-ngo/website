/**
 * After a payment: each funded wish is sealed in an envelope addressed by age, neighbourhood and item, and dropped
 * in the delivery bag; then the thank-you. With motion off the envelopes are already in the bag. A partial refund is
 * said above the bag, a full refund instead of it.
 */
import { esc } from "../../lib/escape";
import { ART, BAG, ENVELOPE } from "../../lib/gift-a-smile/art";
import type { CheckoutStrings } from "../../lib/gift-a-smile/page-state";
import { childLine, plural } from "../../lib/gift-a-smile/text";
import { on } from "../dom";
import { play } from "../sound";
import type { JarWish } from "./store";

export interface Outcome {
  funded: JarWish[];
  /** the heading when nothing went in the bag; "Payment received" when not given */
  heading?: string;
  /** said above everything else: a partial refund, a full refund, or a payment this page couldn't confirm */
  note: string;
  receipt: boolean;
}

export function showEnding(
  el: HTMLElement,
  s: CheckoutStrings,
  outcome: Outcome
) {
  const { funded, heading, note, receipt } = outcome;
  const n = funded.length;
  const again = `<p class="ga-ctas"><button type="button" class="pi-btn pi-btn--ghost" data-ga="again" data-key="again">${esc(s.again)}</button></p>`;
  const noteHtml = note ? `<p class="ga-notice">${esc(note)}</p>` : "";
  if (!n) {
    el.innerHTML = `<h2 class="ga-h2">${esc(heading ?? s.paymentReceived)}</h2>${noteHtml}${again}`;
    return;
  }
  el.innerHTML = `${noteHtml}<h2 class="ga-h2" data-ga="ending-h">${esc(plural(n, s.sealing))}</h2>
    <div class="ga-sendrow">
      <div><ul class="ga-envs" data-ga="envs">${funded
        .map(
          (w) =>
            `<li class="ga-envwrap"><span class="ga-envnote">${ART[w.item.art]}</span><span class="ga-envbox">${ENVELOPE}<span class="ga-envlabel">${esc(childLine(w).replace(/ from .*/, ""))}<b>${esc(w.neighbourhood)}</b>${esc(w.item.name)}</span></span></li>`
        )
        .join("")}</ul>
      <div class="ga-thanks" data-ga="thanks"><p class="ga-big">${esc(plural(n, s.thanks))}</p>
        <p class="ga-lede">${esc(s.thanksLine)}${receipt ? ` ${esc(s.thanksReceipt)}` : ""}</p>${again}</div></div>
      <div class="ga-bag">${BAG}<b data-ga="bag-n">0</b><span>${esc(s.bag)}</span></div>
    </div>`;
  const bag = el.querySelector<HTMLElement>(".ga-bag")!;
  const count = el.querySelector<HTMLElement>('[data-ga="bag-n"]')!;
  const wraps = [...el.querySelectorAll<HTMLElement>(".ga-envwrap")];
  const finish = () => {
    count.textContent = String(n);
    el.querySelector('[data-ga="ending-h"]')!.textContent = plural(n, s.sealed);
    // the envelopes are in the bag: the thank-you takes their place
    el.querySelector<HTMLElement>('[data-ga="envs"]')!.hidden = true;
    el.querySelector('[data-ga="thanks"]')!.classList.add("is-in");
  };
  if (!on()) {
    if (n) play("settle");
    return finish();
  }
  wraps.forEach((wrap, i) => {
    const at = 500 + i * 900;
    // the note slips into the envelope
    wrap
      .querySelector(".ga-envnote")
      ?.animate(
        [
          { transform: "translateY(-10px) scale(1)" },
          { transform: "translateY(-34px) scale(1.05)", offset: 0.3 },
          { transform: "translateY(64px) scale(.5,.2)", opacity: 0 },
        ],
        { duration: 520, delay: at, fill: "forwards", easing: "ease-in" }
      );
    setTimeout(() => {
      wrap.classList.add("is-shut");
      play("fold");
    }, at + 520);
    // and the sealed envelope drops into the bag
    setTimeout(() => {
      const a = wrap.getBoundingClientRect();
      const b = bag.getBoundingClientRect();
      const dx = b.left + b.width / 2 - a.left - a.width / 2;
      const drop = wrap.animate(
        [
          { transform: "none" },
          {
            transform: `translate(${dx * 0.6}px,${b.top - a.top - 120}px) rotate(-14deg) scale(.8)`,
            offset: 0.6,
          },
          {
            transform: `translate(${dx}px,${b.top - a.top + 30}px) rotate(8deg) scale(.3)`,
            opacity: 0,
          },
        ],
        { duration: 620, fill: "forwards", easing: "cubic-bezier(.4,0,.6,1)" }
      );
      const landed = () => {
        count.textContent = String(i + 1);
        play("settle");
        bag.animate(
          [
            { transform: "scale(1)" },
            { transform: "scale(1.08,.94)" },
            { transform: "scale(.97,1.04)" },
            { transform: "scale(1)" },
          ],
          { duration: 380 }
        );
        if (i === wraps.length - 1) finish();
      };
      drop.finished.then(landed, landed);
    }, at + 760);
  });
}
