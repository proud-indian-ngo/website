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
  car: gift(
    `<path d="M51 30V14"/><circle class="fm" cx="51" cy="12" r="2.5"/><path class="fs" d="M7 44v-8c0-3 2-5 5-5h9l6-8h13l7 8h6c3 0 5 2 5 5v8z"/><path class="fw" d="M25 31l4-5h9l4 5z"/><circle class="fw" cx="18" cy="45" r="6"/><circle class="fw" cx="46" cy="45" r="6"/><path class="t" d="M30 38h6"/>`
  ),
  watch: gift(
    `<path class="fm" d="M24 5h16l-2 14H26z"/><path class="fm" d="M26 45h12l2 14H24z"/><path class="t" d="M29 51h6M29 55h6"/><path d="M47 32h3"/><circle class="fs" cx="32" cy="32" r="15"/><circle class="fw" cx="32" cy="32" r="10.5"/><path class="t2" d="M32 25v7l5 3"/>`
  ),
  plush: gift(
    `<circle class="fm" cx="19" cy="13" r="6"/><circle class="fm" cx="45" cy="13" r="6"/><path class="t" d="M17 15a3 3 0 0 1 3-3M47 15a3 3 0 0 0-3-3"/><ellipse class="fm" cx="32" cy="46" rx="15" ry="12"/><ellipse class="fw" cx="32" cy="48" rx="7" ry="6"/><circle class="fm" cx="32" cy="24" r="13"/><ellipse class="fw" cx="32" cy="29" rx="6" ry="4.5"/><ellipse class="fi" cx="32" cy="27.5" rx="2" ry="1.2"/><circle class="fi" cx="27" cy="21" r="1.2"/><circle class="fi" cx="37" cy="21" r="1.2"/>`
  ),
  sling: gift(
    `<path d="M17 36C13 8 51 8 47 36"/><rect class="fs" x="13" y="32" width="38" height="24" rx="6"/><path class="fm" d="M13 39c0-5 2-7 7-7h24c5 0 7 2 7 7l-19 9z"/><circle class="fw" cx="32" cy="46" r="2.5"/>`
  ),
  shades: gift(
    `<path class="fs" d="M8 32c0-17 32-17 32 0h13c2 0 2 4 0 4H8z"/><circle class="fm" cx="24" cy="19" r="2"/><path class="t" d="M24 21v11"/><path class="fi" d="M10 44h16l-1 6c-1 4-13 4-14 0z"/><path class="fi" d="M38 44h16l-1 6c-1 4-13 4-14 0z"/><path d="M26 45c3-2 9-2 12 0"/>`
  ),
  games: gift(
    `<path class="fw" d="M18 30h10l3 17H15z"/><circle class="fw" cx="23" cy="22" r="7"/><rect class="fw" x="10" y="47" width="26" height="7" rx="2"/><g transform="rotate(12 46 41)"><rect class="fm" x="35" y="30" width="22" height="22" rx="4"/><circle class="fi" cx="41" cy="36" r="1"/><circle class="fi" cx="46" cy="41" r="1"/><circle class="fi" cx="51" cy="46" r="1"/></g>`
  ),
  wallet: gift(
    `<path class="fw" d="M14 21l3-11 30 5-1 6z"/><rect class="fm" x="8" y="20" width="48" height="34" rx="5"/><path class="fs" d="M40 30h16v14H40a7 7 0 0 1 0-14z"/><circle class="fw" cx="42" cy="37" r="2.5"/>`
  ),
  crossword: gift(
    `<rect class="fw" x="10" y="10" width="44" height="44" rx="3"/><path class="fi t" d="M43 10h11v11H43zM10 32h11v11H10zM32 43h11v11H32z"/><path class="fs t" d="M10 10h11v11H10zM21 21h11v11H21zM32 32h11v11H32z"/><path class="t" d="M21 10v44M32 10v44M43 10v44M10 21h44M10 32h44M10 43h44"/><rect x="10" y="10" width="44" height="44" rx="3"/>`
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

/** The notes inside the jar (its .ga-notes), piled from the bottom: one for every nine Wishes, enough to see the jar
 *  empty over the weeks and few enough to draw. */
export function jarNotes(wishes: number) {
  const fills = ["fp", "fs", "fm", "fw", "fp"];
  let out = "";
  for (let i = 0; i < Math.ceil(wishes / 9); i++) {
    const row = Math.floor(i / 8);
    const x = 54 + ((i % 8) * 27 + ((i * 37) % 13)) + (row % 2) * 10;
    const y = 352 - row * 21 - ((i * 53) % 9);
    out += `<g transform="translate(${x} ${y}) rotate(${((i * 47) % 70) - 35})"><g class="ga-n">${note(fills[i % fills.length]!)}</g></g>`;
  }
  return out;
}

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
