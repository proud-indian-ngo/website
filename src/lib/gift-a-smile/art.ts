/**
 * Gift a Smile's drawings, as SVG strings: the build prints them into the page and the browser script into the
 * letters, so they live here, without dependencies. Hand-drawn in the brand's 3px ink line. Colours come from classes
 * (gift-a-smile-page.css): .fs sky, .fm marigold, .fw white, .fp paper, .fi ink; .t is the thin line.
 */
const svg = (cls: string, box: string, body: string) =>
  `<svg class="${cls}" viewBox="${box}" aria-hidden="true">${body}</svg>`;
const gift = (body: string) => svg("ga-art", "0 0 64 64", body);

/** One drawing per kind of gift. A feed item finds its drawing by a word in its name (gift-a-smile.yaml → items);
 *  anything unknown gets the wrapped box. */
export const ART = {
  badminton: gift(
    `<ellipse class="fs" cx="24" cy="21" rx="13" ry="16" transform="rotate(-24 24 21)"/><path class="t" d="M15 12l17 19M12 22l20-2M21 8l7 27"/><path d="M31 36l12 20"/><path class="fw" d="M48 14l8 9-11 3z"/><circle class="fm" cx="45.5" cy="28" r="3.5"/>`
  ),
  cricket: gift(
    `<path class="fm" d="M40 8l7 6-21 30c-3 4-10 0-8-5z"/><path d="M44 11l8-8"/><path class="t" d="M27 33l7 5"/><circle class="fw" cx="46" cy="48" r="8"/><path class="t" d="M40 44c4 2 8 6 9 11"/>`
  ),
  kit: gift(
    `<path class="fm" d="M12 44L38 12l9 7-26 32-11 4z"/><path d="M34 17l9 7M12 44l9 7"/><rect class="fs" x="36" y="34" width="20" height="22" rx="3" transform="rotate(8 46 45)"/><path class="t" d="M41 41h10M41 47h10"/>`
  ),
  lunch: gift(
    `<rect class="fs" x="8" y="22" width="48" height="30" rx="7"/><path d="M8 32h48"/><rect class="fw" x="27" y="28" width="10" height="8" rx="2"/><path d="M22 22c0-10 20-10 20 0"/>`
  ),
  football: gift(
    `<circle class="fw" cx="32" cy="34" r="21"/><path class="fi" d="M32 24l9 7-3.5 11h-11L23 31z"/><path class="t2" d="M32 24v-11M41 31l11-4M37.5 42l7 9M26.5 42l-7 9M23 31l-11-4"/>`
  ),
  colours: gift(
    `<path class="fm" d="M14 54V22l5-9 5 9v32z"/><path class="fs" d="M27 54V26l5-9 5 9v28z"/><path class="fw" d="M40 54V22l5-9 5 9v32z"/><path class="t" d="M14 44h10M27 44h10M40 44h10"/>`
  ),
  bag: gift(
    `<path class="fm" d="M14 28c0-12 36-12 36 0v22c0 4-3 6-6 6H20c-3 0-6-2-6-6z"/><path d="M24 19c0-11 16-11 16 0"/><rect class="fw" x="22" y="36" width="20" height="13" rx="3"/><path d="M14 31h36"/>`
  ),
  bottle: gift(
    `<path class="fs" d="M24 22h16l3 8v22c0 3-2 5-5 5H26c-3 0-5-2-5-5V30z"/><rect class="fw" x="25" y="10" width="14" height="10" rx="2"/><path class="t" d="M21 38h22"/><path d="M39 12c8-2 10 6 6 10"/>`
  ),
  gift: gift(
    `<path class="fm" d="M32 20C24 8 14 14 20 20z"/><path class="fm" d="M32 20c8-12 18-6 12 0z"/><rect class="fs" x="9" y="20" width="46" height="11" rx="3"/><path class="fw" d="M13 31h38v21c0 3-2 5-5 5H18c-3 0-5-2-5-5z"/><path class="fm" d="M28 20h8v37h-8z"/>`
  ),
} as const;

export type ArtKey = keyof typeof ART;

/** The kinds of fundraiser on the invite: a birthday cake, a team at work, a building. */
export const OCCASIONS = {
  cake: gift(
    `<path class="t" d="M6 56h52"/><rect class="fm" x="10" y="34" width="44" height="20" rx="3"/><path class="fw" d="M10 34h44v6c-4 4-7 4-11 0-4 4-7 4-11 0-4 4-7 4-11 0-4 4-7 4-11 0z"/><rect class="fs" x="18" y="22" width="5" height="12" rx="1.5"/><rect class="fs" x="29.5" y="20" width="5" height="14" rx="1.5"/><rect class="fs" x="41" y="22" width="5" height="12" rx="1.5"/><path class="fm" d="M20.5 11c-3 4-2 7 0 7s3-3 0-7zM32 9c-3 4-2 7 0 7s3-3 0-7zM43.5 11c-3 4-2 7 0 7s3-3 0-7z"/>`
  ),
  team: gift(
    `<path class="fs" d="M4 56c0-10 6-16 13-16s13 6 13 16z"/><circle class="fw" cx="17" cy="30" r="7"/><path class="fm" d="M34 56c0-10 6-16 13-16s13 6 13 16z"/><circle class="fw" cx="47" cy="30" r="7"/><path class="fw" d="M19 58c0-11 6-18 13-18s13 7 13 18z"/><circle class="fp" cx="32" cy="27" r="8"/>`
  ),
  building: gift(
    `<path class="t" d="M4 57h56"/><rect class="fs" x="14" y="14" width="36" height="43" rx="2"/><path class="fm" d="M10 16L32 5l22 11z"/><rect class="fw" x="20" y="22" width="7" height="7" rx="1"/><rect class="fw" x="37" y="22" width="7" height="7" rx="1"/><rect class="fw" x="20" y="35" width="7" height="7" rx="1"/><rect class="fw" x="37" y="35" width="7" height="7" rx="1"/><path class="fm" d="M28 57V47h8v10z"/>`
  ),
} as const;

const JAR_BODY =
  "M72 78C44 96 32 124 32 162V326c0 28 20 44 48 44h140c28 0 48-16 48-44V162c0-38-12-66-40-84z";
/** The wish jar. The script draws the folded notes into .ga-notes; the glass front sits over them. */
export const JAR = svg(
  "ga-art ga-jar",
  "0 0 300 390",
  `<defs><clipPath id="ga-jar-clip"><path d="${JAR_BODY}"/></clipPath></defs>
  <path class="ga-glass" d="${JAR_BODY}"/>
  <g class="ga-notes t" clip-path="url(#ga-jar-clip)"></g>
  <path d="${JAR_BODY}"/>
  <rect class="ga-glass" x="62" y="44" width="176" height="36" rx="10"/>
  <path class="ga-shine" d="M52 176c-2 40-2 90 2 130M66 150c-3 10-5 20-6 30"/>
  <path class="t" d="M246 190c2 30 2 70-2 104"/>
  <g class="ga-lid"><rect class="fm" x="54" y="22" width="192" height="30" rx="9"/><path class="t" d="M70 37h160"/></g>`
);

/** One folded note, drawn around its own centre; `fill` is one of the fill classes. */
export const note = (fill: string) =>
  `<path class="${fill}" d="M-17 -11H9L17 -3V11H-17Z"/><path d="M9 -11V-3H17M-10 2H8"/>`;

/** The empty hand: three blank notes fanned out where the drawn ones will land, and a dashed trail from the jar. */
export const BLANK_NOTES = svg(
  "ga-art ga-blanks",
  "0 0 260 190",
  `<path class="t ga-trail" d="M4 150C40 176 84 168 96 132"/>
  <g class="ga-blank"><g transform="translate(150 118) rotate(-12) scale(2.6)">${note("fw")}</g></g>
  <g class="ga-blank"><g transform="translate(196 70) rotate(9) scale(2.3)">${note("fs")}</g></g>
  <g class="ga-blank"><g transform="translate(110 54) rotate(-4) scale(2)">${note("fm")}</g></g>`
);

/** An envelope, drawn with its flap open (.ga-flap-open) and shut (.ga-flap-shut); CSS shows one of them. */
export const ENVELOPE = svg(
  "ga-art ga-env",
  "0 0 200 150",
  `<path class="ga-flap-open fp" d="M6 46L100 -8L194 46"/><rect class="fw" x="6" y="46" width="188" height="98" rx="8"/><path class="t" d="M6 138L78 92M194 138L122 92"/><path class="ga-flap-shut fp" d="M6 50L100 108L194 50"/>`
);

/** The delivery bag the sealed envelopes drop into. */
export const BAG = svg(
  "ga-art ga-bagart",
  "0 0 240 250",
  `<path d="M78 86C74 30 166 30 162 86"/><path class="t" d="M96 86C94 50 146 50 144 86"/><path class="fm" d="M40 84h160l18 138c2 12-6 22-18 22H40c-12 0-20-10-18-22z"/><path class="fs" d="M40 84h160l4 30H36z"/><path class="fw" d="M120 206c-34-22-44-40-34-54c9-12 26-8 34 6c8-14 25-18 34-6c10 14 0 32-34 54z"/>`
);
