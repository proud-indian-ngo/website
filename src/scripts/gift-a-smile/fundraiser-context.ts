/**
 * Whether this page is a Fundraiser's (/gift-a-smile/f/<slug>/), and which one. The checkout reads it to count a
 * payment to the Fundraiser. In development, where nothing rewrites the address, /gift-a-smile/f/?s=<slug> works too.
 */
import { SLUG } from "../../lib/gift-a-smile/api";

function read(): string | null {
  if (!document.querySelector("[data-ga-fundraiser]")) return null;
  const slug =
    /^\/gift-a-smile\/f\/([^/]+)\/?$/.exec(location.pathname)?.[1] ??
    new URLSearchParams(location.search).get("s");
  return slug && SLUG.test(slug) ? slug : null;
}

export const fundraiserSlug = read();
/** the checkout says a payment went through, so the Fundraiser's count can be read again */
export const PAID = "ga:paid";
