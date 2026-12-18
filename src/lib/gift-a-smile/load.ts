/**
 * Build-time Gift a Smile data: the feed, fetched once per build. pi-dash asks for a rebuild when it changes, as it
 * does for events. When the variable is unset, the request fails or times out, or the answer has the wrong shape, there
 * is no Campaign: /gift-a-smile/ is then the "before opening" story without a date, and the build never fails.
 */
import { API, type Campaign, type Wish, getFeed } from "./api";

/** What /gift-a-smile/ shows: the Campaign's status, with "draft" and "no Campaign" both as "before". */
export type View = "before" | "open" | "closed" | "results";

interface LoadedCampaign {
  campaign: Campaign | null;
  wishes: Wish[];
  view: View;
}

const BUILD_TIMEOUT_MS = 8000;

function viewOf(campaign: Campaign | null): View {
  if (!campaign || campaign.status === "draft") return "before";
  if (campaign.status === "open") return "open";
  return campaign.status === "handed_over" && campaign.results
    ? "results"
    : "closed";
}

let loaded: Promise<LoadedCampaign> | undefined;
/** Once per build, so every page agrees; on every render in `astro dev`, so a failed fetch doesn't stick. */
export const loadCampaign = () =>
  import.meta.env.DEV ? fetchCampaign() : (loaded ??= fetchCampaign());

async function fetchCampaign(): Promise<LoadedCampaign> {
  const none: LoadedCampaign = { campaign: null, wishes: [], view: "before" };
  if (!API) return none;
  try {
    const { campaign, wishes } = await getFeed(BUILD_TIMEOUT_MS);
    console.info(
      `[gift-a-smile] ${campaign ? `${campaign.status}, ${wishes.length} wishes` : "no campaign"} from ${API}`
    );
    return { campaign, wishes, view: viewOf(campaign) };
  } catch (error) {
    const why = (error as Error).message;
    console.warn(`[gift-a-smile] ${why}; built without the wishlist`);
    // a GitHub Actions annotation, so a build without the wishlist shows on the run instead of only in its log
    if (process.env.GITHUB_ACTIONS)
      console.log(
        `::warning title=Gift a Smile feed::${why}; built without the wishlist`
      );
    return none;
  }
}
