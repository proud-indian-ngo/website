/**
 * Follows pi-dash's status endpoint: once on load, then every 30 seconds while the page is visible, and again when a
 * hidden tab comes back after longer than that. A failed request is reported too, so the page can pause picking.
 * Once `settled` says the page has nothing left to follow (a closed Campaign), the rhythm stops for good.
 */
import { type Status, getStatus } from "../../lib/gift-a-smile/api";

const EVERY_MS = 30_000;

export function followStatus(
  onStatus: (status: Status) => void,
  onDown: () => void,
  settled: () => boolean
) {
  let last = 0;
  let busy = false;
  const check = async () => {
    if (busy || document.hidden) return;
    busy = true;
    last = Date.now();
    try {
      onStatus(await getStatus());
    } catch {
      onDown();
    }
    busy = false;
  };
  const rhythm = () => {
    if (settled()) return clearInterval(timer);
    check();
  };
  const timer = setInterval(rhythm, EVERY_MS);
  document.addEventListener("visibilitychange", () => {
    if (Date.now() - last >= EVERY_MS) rhythm();
  });
  check();
  /** ask now, outside the rhythm (after a payment, or when a Wish turned out to be taken) */
  return check;
}
