/**
 * The wishlist's state in the browser: the Wishes the page was built with, what pi-dash's status endpoint last said
 * about them, and what the donor is holding. Nothing is reserved by picking: a Hold only starts at Pay, so a Wish in
 * the hand can still be taken by someone else, and `apply` then drops it and reports it.
 */
import { MAX_WISHES, type Status } from "../../lib/gift-a-smile/api";
import type { View } from "../../lib/gift-a-smile/load";
import type { Item, WishlistState } from "../../lib/gift-a-smile/page-state";

export interface JarWish {
  id: string;
  age: number;
  neighbourhood: string;
  item: Item;
}

function readState(): WishlistState | null {
  const el = document.getElementById("ga-state");
  return el?.textContent ? (JSON.parse(el.textContent) as WishlistState) : null;
}

export const page = readState();
export const wishes: JarWish[] = (page?.wishes ?? []).map(
  ([id, age, place, item]) => ({
    id,
    age,
    neighbourhood: page!.places[place]!,
    item: page!.items[item]!,
  })
);
const byId = new Map(wishes.map((w) => [w.id, w]));

export const state = {
  view: (page?.view ?? "before") as View,
  /** a status has arrived at least once, so the counts are real */
  known: false,
  /** the last status request failed: the jar stays as it was and picking is paused */
  paused: false,
  funded: new Set<string>(),
  /** someone is paying for these right now */
  held: new Set<string>(),
  /** Wish ids in the donor's hand, in the order they were pulled out */
  picked: [] as string[],
  /** only draw this kind of gift */
  filter: null as Item | null,
  /** how many the draw button pulls out: one of COUNTS */
  count: 3,
  /** checkout owns the picked Wishes: status changes must not take them out of the hand */
  locked: false,
  /** where the donor is: at the jar, in the checkout, or at the ending after a payment */
  step: "browse" as "browse" | "checkout" | "done",
};

const isFree = (w: JarWish) =>
  !(
    state.funded.has(w.id) ||
    state.held.has(w.id) ||
    state.picked.includes(w.id)
  );
/** the Wishes with these ids; ids the page was not built with are dropped */
export const wishesOf = (ids: string[]) =>
  ids.map((id) => byId.get(id)).filter((w) => w !== undefined);
export const picked = () => wishesOf(state.picked);
export const total = () => picked().reduce((sum, w) => sum + w.item.price, 0);
export const room = () => MAX_WISHES - state.picked.length;
/** the sizes of a draw the donor can choose from */
export const COUNTS = [1, 3, 5, MAX_WISHES];
/** Wishes still in the jar: not paid for, not being paid for, not in this donor's hand */
export const inJar = () => wishes.filter(isFree);

/** up to `count` free Wishes at random, of the filtered kind when one is chosen */
export function draw(count: number): JarWish[] {
  const pool = inJar().filter((w) => !state.filter || w.item === state.filter);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  const drawn = pool.slice(0, Math.max(0, Math.min(count, room())));
  state.picked.push(...drawn.map((w) => w.id));
  return drawn;
}

export function putBack(id: string) {
  state.picked = state.picked.filter((p) => p !== id);
}

/** What a status changed, for the page to tell the donor about. */
export interface Change {
  /** Wishes paid for since the last status (empty on the first) */
  granted: JarWish[];
  /** Wishes that left the donor's hand because someone else took them */
  lost: JarWish[];
}

/** Wishes of a Basket this page just let go, and until when a status that still lists them as held is not believed:
 *  pi-dash's status is a few seconds old, and it would report the donor's own Wishes as taken by someone else. */
const letGo = new Map<string, number>();
export function released(ids: string[]) {
  for (const id of ids) letGo.set(id, Date.now() + 30_000);
}

export function apply(status: Status): Change {
  const first = !state.known;
  const granted = first
    ? []
    : status.funded
        .filter((id) => !state.funded.has(id))
        .map((id) => byId.get(id))
        .filter((w) => w !== undefined);
  state.funded = new Set(status.funded);
  for (const [id, until] of letGo)
    if (!status.unavailable.includes(id) || Date.now() > until)
      letGo.delete(id);
  state.held = new Set(status.unavailable.filter((id) => !letGo.has(id)));
  state.known = true;
  state.paused = false;
  const lost = state.locked
    ? []
    : picked().filter((w) => state.funded.has(w.id) || state.held.has(w.id));
  for (const w of lost) putBack(w.id);
  return { granted: granted.filter((w) => !lost.includes(w)), lost };
}
