/**
 * The wish jar's one-shots, all of them decoration on top of a page that is already in its finished state: the lid
 * pops and the jar shakes, folded notes fly from its mouth to the letters in the hand, each letter unfolds, and a note
 * leaves when someone else grants a wish. With motion off (Pause motion, or reduced motion) none of them run and the
 * letters are simply there.
 */
import { on } from "../dom";

const FILLS = ["fp", "fs", "fm", "fw"];
const SPRING = "cubic-bezier(.3,1.4,.5,1)";

/** a small fixed-position piece (a folded note, a spark) that removes itself when its animation ends */
function piece(
  cls: string,
  keyframes: Keyframe[],
  options: KeyframeAnimationOptions
) {
  const el = document.createElement("span");
  el.className = cls;
  el.setAttribute("aria-hidden", "true");
  document.body.append(el);
  const animation = el.animate(keyframes, { fill: "both", ...options });
  animation.finished.then(() => el.remove()).catch(() => el.remove());
  return animation;
}

/** The lid lifts, the jar shakes, the notes inside jump and sparks leave the mouth. */
export function popJar(jar: HTMLElement, count: number) {
  if (!on()) return;
  const open = "translate(34px,-46px) rotate(24deg)";
  jar
    .querySelector(".ga-lid")
    ?.animate(
      [
        { transform: "none" },
        { transform: open, offset: 0.25 },
        { transform: open, offset: 0.8 },
        { transform: "none" },
      ],
      { duration: 900 + count * 150, easing: SPRING }
    );
  jar.animate(
    [
      { rotate: "0deg" },
      { rotate: "-5deg" },
      { rotate: "4deg" },
      { rotate: "-2deg" },
      { rotate: "0deg" },
    ],
    {
      duration: 520,
      easing: "ease-out",
    }
  );
  jar.querySelectorAll(".ga-n").forEach((n, i) =>
    n.animate(
      [
        { transform: "translateY(0) rotate(0)" },
        {
          transform: `translateY(${-14 - ((i * 7) % 26)}px) rotate(${((i * 31) % 50) - 25}deg)`,
          offset: 0.4,
        },
        { transform: "translateY(0) rotate(0)" },
      ],
      {
        duration: 620,
        delay: (i % 6) * 25,
        easing: "cubic-bezier(.3,1.5,.6,1)",
      }
    )
  );
  const mouth = jar.getBoundingClientRect();
  const x = mouth.left + mouth.width / 2;
  const y = mouth.top + 40;
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    piece(
      "ga-spark",
      [
        {
          transform: `translate(${x}px,${y}px) translate(-50%,-50%) scale(.2)`,
          opacity: 1,
        },
        {
          transform: `translate(${x + Math.cos(angle) * 90}px,${y + Math.sin(angle) * 70 - 70}px) translate(-50%,-50%) scale(1) rotate(90deg)`,
          opacity: 0,
        },
      ],
      { duration: 700, easing: "cubic-bezier(.2,.8,.3,1)" }
    );
  }
}

/** A folded note flies from the jar's mouth to `card` (the `index`th of this draw); resolves when it lands. */
export function flyNote(
  jar: HTMLElement,
  card: HTMLElement,
  index: number
): Promise<unknown> {
  const from = jar.getBoundingClientRect();
  const to = card.getBoundingClientRect();
  const x0 = from.left + from.width / 2 - 17;
  const y0 = from.top + 30;
  const x1 = to.left + to.width / 2 - 17;
  const y1 = to.top + to.height / 2 - 12;
  const top = Math.min(y0, y1) - 150 - index * 12;
  return piece(
    `ga-fly ${FILLS[index % FILLS.length]}`,
    [
      {
        transform: `translate(${x0}px,${y0 + 70}px) rotate(-30deg) scale(.6)`,
        opacity: 0,
      },
      {
        transform: `translate(${x0}px,${y0 - 40}px) rotate(10deg) scale(1.1)`,
        opacity: 1,
        offset: 0.22,
      },
      {
        transform: `translate(${(x0 + x1) / 2}px,${top}px) rotate(200deg) scale(1.5)`,
        opacity: 1,
        offset: 0.6,
      },
      {
        transform: `translate(${x1}px,${y1}px) rotate(356deg) scale(2.6)`,
        opacity: 1,
      },
    ],
    {
      duration: 900,
      delay: 180 + index * 150,
      easing: "cubic-bezier(.45,0,.25,1)",
    }
  ).finished;
}

/** A letter opens from a small folded square: sideways, then downwards. */
export function unfold(card: HTMLElement) {
  card.animate(
    [
      { clipPath: "inset(0 55% 55% 0)", transform: "scale(.6) rotate(-8deg)" },
      {
        clipPath: "inset(0 0 55% 0)",
        transform: "scale(.9) rotate(3deg)",
        offset: 0.45,
      },
      {
        clipPath: "inset(0 0 0 0)",
        transform: "scale(1.04) rotate(0)",
        offset: 0.85,
      },
      { clipPath: "inset(0 0 0 0)", transform: "none" },
    ],
    { duration: 560, easing: "cubic-bezier(.2,.9,.3,1)" }
  );
}

/** A wish put back: its letter folds into a note at `from` (where the letter was) and flies back into the jar's mouth,
 *  and the jar gives a small shake as it lands. */
export function noteReturns(from: DOMRect, jar: HTMLElement) {
  if (!on()) return;
  const to = jar.getBoundingClientRect();
  const x0 = from.left + from.width / 2 - 17;
  const y0 = from.top + from.height / 2 - 12;
  const x1 = to.left + to.width / 2 - 17;
  const y1 = to.top + 30;
  const top = Math.min(y0, y1) - 120;
  piece(
    "ga-fly fw",
    [
      {
        transform: `translate(${x0}px,${y0}px) rotate(0) scale(2.6)`,
        opacity: 1,
      },
      {
        transform: `translate(${(x0 + x1) / 2}px,${top}px) rotate(-160deg) scale(1.4)`,
        opacity: 1,
        offset: 0.55,
      },
      {
        transform: `translate(${x1}px,${y1 - 10}px) rotate(-330deg) scale(.9)`,
        opacity: 1,
        offset: 0.85,
      },
      {
        transform: `translate(${x1}px,${y1 + 60}px) rotate(-350deg) scale(.6)`,
        opacity: 0,
      },
    ],
    { duration: 780, easing: "cubic-bezier(.45,0,.25,1)" }
  ).finished.then(
    () =>
      jar.animate(
        [
          { rotate: "0deg" },
          { rotate: "-3deg" },
          { rotate: "2deg" },
          { rotate: "0deg" },
        ],
        { duration: 320, easing: "ease-out" }
      ),
    () => undefined
  );
}

/** Someone else granted a wish: one note leaves the jar. */
export function noteLeaves(jar: HTMLElement) {
  if (!on()) return;
  const from = jar.getBoundingClientRect();
  if (from.bottom < 0 || from.top > innerHeight) return;
  const x = from.left + from.width / 2 - 17;
  const y = from.top + 20;
  piece(
    "ga-fly fs",
    [
      { transform: `translate(${x}px,${y + 50}px) rotate(0)`, opacity: 0 },
      {
        transform: `translate(${x + 20}px,${y - 10}px) rotate(20deg)`,
        opacity: 1,
        offset: 0.3,
      },
      {
        transform: `translate(${x + 70}px,${y - 150}px) rotate(60deg)`,
        opacity: 0,
      },
    ],
    { duration: 1400, easing: "ease-out" }
  );
}

/** a short squash, for a counter that just changed */
export function bump(el: Element | null) {
  if (on())
    el?.animate([{ scale: 1 }, { scale: 1.08 }, { scale: 1 }], {
      duration: 320,
      easing: "ease-out",
    });
}
