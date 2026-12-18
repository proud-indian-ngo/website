/** /gift-a-smile/index.md: the Gift a Smile page as Markdown, served at /gift-a-smile/ to `Accept: text/markdown`. */
import type { APIRoute } from "astro";

import { giftASmileMarkdown, markdownResponse } from "../../lib/page-markdown";

export const GET: APIRoute = async ({ site }) =>
  markdownResponse(await giftASmileMarkdown(site));
