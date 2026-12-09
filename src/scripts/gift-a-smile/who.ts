/** The list of who has given to a Fundraiser: first names (or "A friend") and wish counts. Never an amount. */
import { esc } from "../../lib/escape";
import type { Contributor } from "../../lib/gift-a-smile/api";
import { type Plural, plural } from "../../lib/gift-a-smile/text";

export const whoHtml = (contributors: Contributor[], count: Plural) =>
  contributors
    .map(
      (c) =>
        `<li><b>${esc(c.name)}</b><span>${esc(plural(c.wishes, count))}</span></li>`
    )
    .join("");
