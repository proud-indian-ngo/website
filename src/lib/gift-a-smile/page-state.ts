/**
 * What the wishlist's markup hands its browser script (src/scripts/gift-a-smile/), as JSON in the page: the Wishes
 * from the build, packed small (several hundred of them share a few items and places), and the words the script
 * writes. Built by WishJar.astro, read by wishlist.ts.
 */
import type { CollectionEntry } from "astro:content";

import type { Wish } from "./api";
import type { ArtKey } from "./art";
import type { View } from "./load";
import { type ItemRule, ruleFor } from "./text";

type Copy = CollectionEntry<"giftASmile">["data"];
export type Strings = Copy["jar"]["strings"];
export type CheckoutStrings = Copy["checkout"]["strings"];
export type FundraiserStrings = Copy["fundraiser"]["strings"];
export type CreateStrings = Copy["fundraiser"]["create"]["strings"];
export type ManageStrings = Copy["fundraiser"]["manage"]["strings"];

/** One kind of gift at one price. */
export interface Item {
  name: string;
  price: number;
  art: ArtKey;
  note: string;
}

export interface WishlistState {
  view: View;
  items: Item[];
  places: string[];
  /** [id, age, index into places, index into items] */
  wishes: [string, number, number, number][];
  strings: Strings;
  /** absent when paying is not set up (no Turnstile key): the wishlist then stops at the filled-in basket */
  checkout?: {
    strings: CheckoutStrings;
    turnstileKey: string;
    noticeVersion: string;
    /** what the card preview shows, dimmed, until the donor writes something */
    sample: string;
    /** where a donor writes when a payment can't be confirmed */
    email: string;
  };
}

/** Items and places in the order the feed first mentions them. */
export function pack(
  wishes: Wish[],
  rules: ItemRule[],
  fallback: string
): Pick<WishlistState, "items" | "places" | "wishes"> {
  const items: Item[] = [];
  const places: string[] = [];
  const index = <T>(list: T[], found: number, make: () => T) =>
    found >= 0 ? found : list.push(make()) - 1;
  const packed = wishes.map((w): WishlistState["wishes"][number] => [
    w.id,
    w.age,
    index(places, places.indexOf(w.neighbourhood), () => w.neighbourhood),
    index(
      items,
      items.findIndex((i) => i.name === w.item && i.price === w.price),
      () => {
        const rule = ruleFor(w.item, rules);
        return {
          name: w.item,
          price: w.price,
          art: rule?.art ?? "gift",
          note: rule?.note ?? fallback,
        };
      }
    ),
  ]);
  return { items, places, wishes: packed };
}
