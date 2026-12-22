# Events (Volunteer section)

The "Next up" poster shows the next session and the "More weekends" tickets show the three after it.

- **One session.** The tickets row (heading, link and tickets) is hidden.
- **No sessions.** The poster switches to its empty state, with the same cut-out. It shows the "Next up" pill, the alarm clock, "Nothing on the calendar yet.", a line and a "Register on the dashboard" button (`site.yaml` → `links.register`). Its copy is `copy.yaml` → `volunteer.empty`, and its `aria-label` is "No upcoming sessions". The tickets row is hidden.

## The feed

The feed is pi-dash's `GET https://dash.proudindian.ngo/api/public/events` (proud-indian-ngo/dash#150): public, upcoming, not cancelled, never Kalakriti, no personal data, sorted by start time then id.

- **Defaults.** With no query it returns every active city, the next 30 days, at most 20 events.
- **City.** Because of that default, the site asks for Bengaluru with `?city=BLR` (a city code). An unknown or closed city gets a 400 listing the active codes.
- **Other parameters.** `from`, `days` (≤ 90) and `limit` (≤ 50) narrow it further, and a bad parameter gets a 400.
- **City fields.** Each event's `city` is the code (`BLR`) and `cityName` the name (`Bangalore`).
- **Caching and limits.** Responses are cached for 5 minutes (`stale-while-revalidate` an hour), and it allows 60 requests a minute per IP.

## How sessions reach the page

1. **Build time.** `src/lib/events/load.ts` fetches `PUBLIC_EVENTS_URL` (8s timeout) and validates the response against `src/lib/events/contract.ts`: `{ generatedAt, events: [{ id, occurrenceDate, name, summary, startTime, endTime, area, city, team, programme?, signUpUrl }] }`. The poster and tickets are rendered into the HTML.
   - `endTime` equals `startTime` for an open-ended session, which then shows its start time only.
   - `area` is "Neighbourhood, Bangalore", or just the city name when no area is set.
2. **Fallback.** The fallback applies when the variable is unset, or the request fails, times out or returns the wrong shape.
   - The build has no sessions and marks them unavailable.
   - In GitHub Actions the build adds an "Events feed" warning to the run with the reason. A Cloudflare challenge is named, from `cf-mitigated`.
   - `llms.txt`, the pages' Markdown and the `Event` structured data come from the build, so agents then see no sessions until a build succeeds.
   - The poster uses the empty-state layout with the `copy.yaml` → `volunteer.unavailable` copy: "Pick a weekend.", a line and a "See this week's sessions" button to `links.register`. Its `aria-label` is "Upcoming sessions are on the dashboard". The tickets row is hidden.
   - It never claims the calendar is empty, and the public never sees sample sessions or sign-up buttons for sessions that don't exist.
3. **Browser refresh.** On load, `src/scripts/events-refresh.ts` re-fetches the same URL with a ~4s timeout.
   - If the data differs from what was built, it re-renders the poster and tickets with the same renderer the build used (`src/lib/events/render.ts`).
   - In that case it also replaces the "unavailable" poster once live data arrives: with sessions, or with the empty state if the answer is empty.
   - An empty answer is followed: the page switches to the empty state. If the build was empty and the refresh finds sessions, the page switches to the normal poster and tickets.
   - Errors and timeouts keep whatever was built.
4. **Links.** Sign-up links are each event's `signUpUrl`, used exactly as sent: `https://dash.proudindian.ngo/register?interestEventId=<id>[&occDate=YYYY-MM-DD]`.
   - Never build them: `occDate` picks the occurrence of a recurring session, and pi-dash doesn't support other forms.
   - A new volunteer registers, verifies their email and lands on the event with their interest filed. An existing one signs in and taps "Show interest".
   - Only `https://dash.proudindian.ngo/` links are accepted.
   - Times are shown in IST.
5. **CORS.** The feed allows any origin (`Access-Control-Allow-Origin: *`).
   - On `localhost` and `127.0.0.1` the browser still skips the refresh of the production feed, so local runs and the QA don't change with the live sessions.
   - The page then keeps what the build fetched, which is enough for local work.
   - A local mock feed over http still refreshes.

## Testing locally

The events flow can run against a mock endpoint:

```sh
bun scripts/qa/mock-events.ts &                                     # http://127.0.0.1:8788/events
for m in a empty one; do                                            # three builds: many, none, one session
  curl -sX POST 127.0.0.1:8788/mode/$m
  PUBLIC_EVENTS_URL=http://127.0.0.1:8788/events bunx --bun astro build --outDir /tmp/dist-events-$m
done
python3 -m http.server 4330 -d /tmp/dist-events-a &
python3 -m http.server 4331 -d /tmp/dist-events-empty &
python3 -m http.server 4332 -d /tmp/dist-events-one &
bun scripts/qa/events.ts     # switches the mock between a, b, one, empty, slow, error, bad (SITE, SITE_EMPTY, SITE_ONE override the ports)
```

## Rebuilds

pi-dash checks the feed every 5 minutes. When it changed, pi-dash asks for a rebuild by sending the `events-changed` `repository_dispatch` to this repo (see [Deploying](deploying.md)). A nightly rebuild is the backstop. Visitors' browsers refresh the sessions on load either way.
