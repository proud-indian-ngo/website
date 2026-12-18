/**
 * How Gift a Smile words a Wish, shared by the build and the browser script (no dependencies). The public line is
 * always "A 7-year-old from Bellandur, Bengaluru wishes for a badminton set": age, neighbourhood and item, never more.
 */
import type { Wish } from "./api";
import type { ArtKey } from "./art";

export const inr = (rupees: number) => `₹${rupees.toLocaleString("en-IN")}`;

/** "{n} wishes" with n = 3 → "3 wishes" */
export const fillIn = (
  template: string,
  values: Record<string, string | number>
) =>
  template.replace(/\{(\w+)\}/g, (all, key: string) =>
    key in values ? String(values[key]) : all
  );

export interface Plural {
  one: string;
  many: string;
}
/** picks the form for `n` and fills {n} and any other values */
export const plural = (
  n: number,
  forms: Plural,
  values: Record<string, string | number> = {}
) => fillIn(n === 1 ? forms.one : forms.many, { n, ...values });

/** "Badminton set" → "badminton set", for the middle of a sentence */
export const lowerFirst = (text: string) =>
  text.charAt(0).toLowerCase() + text.slice(1);

/** "Badminton set" → "a badminton set", "Art kit" → "an art kit" */
export const withArticle = (item: string) =>
  `${/^[aeiou]/i.test(item) ? "an" : "a"} ${lowerFirst(item)}`;

/** "A 7-year-old from Bellandur, Bengaluru" ("An" before 8, 11 and 18) */
export const childLine = (w: Pick<Wish, "age" | "neighbourhood">) =>
  `${[8, 11, 18].includes(w.age) ? "An" : "A"} ${w.age}-year-old from ${w.neighbourhood}`;

/** A kind of gift: the word that finds it in an item's name, its drawing and the line written on its notes. */
export interface ItemRule {
  match: string;
  art: ArtKey;
  note: string;
}
/** the first rule whose word is in the item's name, or undefined for an item nobody has described yet */
export const ruleFor = (item: string, rules: ItemRule[]) =>
  rules.find((r) => item.toLowerCase().includes(r.match));

/** "4 January 2027", in India's time whatever the reader's */
export const longDate = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date(iso));
