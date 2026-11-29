# Strata plan

This plan rebuilds spotify-discovery as Strata, a portfolio piece for exploring your own Spotify history. Strata shows your saved library as eras over time, shows how your taste drifted, and resurfaces forgotten favourites, with a player alongside. Written 2026-11-29 from a full read of this repo, a check of the current Spotify Web API terms, and the owner's choice of the Strata concept among four proposals. No code has changed yet.

## Decisions

| Topic | Decision |
|-------|----------|
| Audience | Portfolio piece: public repo, live demo, reviewers read the code. Spotify's Development Mode allows only 5 allowlisted users per app, so most visitors use a demo mode with fictional data; the owner and up to 4 allowlisted accounts can sign in for real |
| Concept and scope | Strata. **Now**: today's taste across three periods, plus taste drift. **Eras**: the saved library split into eras over time, each with a detail page. **Rediscover**: forgotten favourites, unexplored discography, save rhythm, decades. **Artist** page. A persistent **player** |
| Time | About 11 focused days across 9 slices. No deadline was set; if one is, use the cut line below |
| Auth | Authorization Code with PKCE in the browser. No server and no client secret: the Express server is deleted, which also retires the secret that leaked into this repo's history. Only `VITE_SPOTIFY_CLIENT_ID` is configured |
| Spotify data | Only endpoints a new Development Mode app can call today. Since November 2024 new apps have no recommendations, related artists, audio features or analysis, or 30-second previews. Since February 2026 they also lose bulk lookups, artist top tracks, new releases and browse categories, and the `popularity` and `followers` fields. Artist `genres` is deprecated and often empty, so nothing depends on it. Everything is derived from your own library, top items, follows, playlists and recent plays |
| Playback | **Spotify Connect** controls playback on another device. **Web Playback SDK** plays in the browser (Premium required, which the app owner must have anyway in Development Mode). **Demo engine** simulates playback without audio. Without Premium, the app reads what is playing but disables the controls |
| UI and motion stack | Rebuilt on [boilerplate-vite](https://github.com/IgrPhillipe/boilerplate-vite): Vite 8, React 19, TanStack Router and Query, Tailwind 4, Base UI, Zustand, ky, MSW 3, Vitest, Playwright. Adds `motion` for springs, layout and shared-element transitions, `d3-scale` and `d3-array` for charts, and `idb-keyval` for the persisted query cache |
| Design identity | The owner's portfolio identity, dark only. Colours: ink `#080808`/`#111111`/`#1A1A1A`, bone `#F2EDE8`, secondary text `#9E9994`, acid `#D4FF47` as a sparing accent. Type: Syne for display, Cormorant Garamond italic for editorial lines, DM Sans for body, IBM Plex Mono for labels and data. 4 px corners |
| Spotify attribution | Follows the [Spotify design guidelines](https://developer.spotify.com/documentation/design): full Spotify logo next to Spotify content, a link back to Spotify on every piece of metadata and artwork, and artwork never cropped, blurred, animated or overlaid. The app name contains no "Spotify" ("for Spotify" is allowed) and its icon avoids Spotify's green and circle |
| Hosting | Static site on Vercel. The demo is on by default for visitors. Spotify redirect URIs: `http://127.0.0.1:5173/callback` locally (`localhost` is no longer accepted) and the Vercel HTTPS URL in production |
| Done means | Public repo with green CI. A live demo that works in one click without signing in. Real sign-in works for allowlisted accounts. Now, Eras, era detail, Rediscover, Artist and the player work end to end in both modes. Reduced motion and reduced transparency are honoured. README with screenshots and a short GIF. GitHub description updated |

### Out of scope

- Recommending music from outside your library (the endpoints are gone for new apps).
- Mood or energy maps (no audio features).
- Previews.
- Lyrics.
- Friends, social features and other users' profiles.
- Image export and share cards.
- Light theme.
- i18n.
- Offline or PWA support.
- A backend or database.
- Analytics.
- Applying for Extended Quota Mode (organizations only).
- "Save this era as a playlist" (`POST /me/playlists` plus `POST /playlists/{id}/items`) is a good first idea for after the MVP.

### Cut line

If time runs short, cut in this order:

1. The ambient background from artwork colours (fall back to flat ink).
2. The save-rhythm heatmap and decades chart (slice 7).
3. Unexplored discography (slice 7).
4. The in-browser Web Playback SDK engine (keep Connect and demo).
5. Scroll-linked layer compression on Eras (keep the plain entrance stagger).

Slices 1 to 6, the Connect and demo player engines, and slice 9 are the minimum for "acceptably complete".

## Data model and Spotify endpoints

All requests go to `https://api.spotify.com/v1` through one ky instance. The instance:

- adds the bearer token;
- refreshes once on 401, with a single shared in-flight refresh;
- honours `Retry-After` on 429;
- shows a quota message when the 429 body has `reason: "QUOTA_EXCEEDED"`.

Responses are parsed with Zod schemas that keep only the fields the app uses.

| View | Endpoints | What is derived |
|------|-----------|-----------------|
| Session | `GET /me` | Display name and avatar. `email`, `country` and `product` are no longer returned, so Premium is detected from player errors instead |
| Now | `GET /me/top/artists` and `GET /me/top/tracks` with `time_range` `short_term` (about 4 weeks), `medium_term` (about 6 months) and `long_term` (about 1 year), `limit=50` | Top lists per period. Taste drift: rising, constants (in all three), fading, new |
| Eras | `GET /me/tracks` (all pages of 50, with `added_at`), `GET /artists/{id}` for era-defining artists only | Eras, their defining artists and opening song, and saves per month |
| Era detail | Cached library plus `GET /albums/{id}` for artwork at full size | Tracks of the era, defining artists, how long it lasted |
| Rediscover | Cached library, the three top-artist lists, `GET /me/player/recently-played` (last 50) | Forgotten favourites, save rhythm (hour × weekday), decades |
| Artist | `GET /artists/{id}`, `GET /artists/{id}/albums?include_groups=album,single`, `GET /me/albums`, cached library | Your saved songs by them, the eras they appear in, albums and singles you don't have |
| Player | `GET /me/player`, `GET /me/player/devices`, `PUT /me/player` (transfer), `PUT /me/player/play` (up to 50 `uris`), `pause`, `next`, `previous`, `seek`, `shuffle`, `repeat`, `PUT /me/library` and `DELETE /me/library` with `GET /me/library/contains` (the like button) | Playback state and the allowed actions (`actions.disallows`) |

Scopes:

```text
user-read-private user-top-read user-read-recently-played user-library-read user-library-modify
user-read-playback-state user-modify-playback-state user-read-currently-playing streaming
```

Only what the views above use; follows and playlists are not read.

### Library sync and caching

- **Persistence:** the TanStack Query cache is persisted to IndexedDB with a 24-hour `maxAge`. A second visit renders from the cache.
- **Incremental sync:** `/me/tracks` returns newest first, so a sync stops at the first `added_at` already cached. A 2,000-song library costs 40 requests the first time and usually one afterwards.
- **Progress:** the first sync shows live progress ("Reading 1,240 of 1,812 saved songs") and renders eras as soon as they can be computed.
- **Concurrency:** 2 requests at a time for library pages and 4 for `/artists/{id}`, capped at about 60 artists, since bulk lookups are gone.
- **Size cap:** libraries above 10,000 songs show the newest 10,000 and say so.

### Derived models

Pure functions in `features/*/utils`, written test-first.

- **`buildEras(savedTracks)`:**
  - bucket saves by month and build an artist-count vector per month;
  - compare 3-month windows by cosine similarity and cut where similarity drops below a threshold;
  - an era lasts at least 2 months, there are at most 12, and small ones merge into a neighbour;
  - each era has a start, an end, a song count, its defining artists, the song that opened it, saves per month, a generated name ("The Phoebe Bridgers era") and a season label ("Spring 2022 – Winter 2023").
- **`tasteDrift(short, medium, long)`:** rising, constants, fading and new artists, with the rank change.
- **`forgottenFavourites(saved, tops, recent)`:** songs saved 12 or more months ago by artists absent from every top list and from the recent plays, grouped by artist.
- **`unexploredDiscography(artistAlbums, savedAlbums, savedTracks)`:** the artist's albums and singles you have neither saved nor saved a track from.
- **`saveRhythm(saved)`:** an hour × weekday heatmap of `added_at` in the local time zone.
- **`decades(saved)`:** a histogram of release years from `album.release_date`.

### Demo mode

- **How it runs:** MSW runs in production as well as development, but only when demo mode is on (the landing page's "Explore the demo" button, or `?demo`). Demo and real modes run the same request, parsing and derivation code.
- **Fixture data:** generated from a fixed seed. About 40 fictional artists and 1,800 saved songs over 6 years, with eras planted on purpose. Top lists that drift between periods. A forgotten-favourites set. Artwork generated as SVG gradients.
- **Labelling:** no real Spotify content appears in the demo, and a "Demo" badge stays visible.

## Screens and flows

- **Landing (`/`):** the Strata wordmark, a short line of copy, "Connect with Spotify" and "Explore the demo". When `VITE_SPOTIFY_CLIENT_ID` is missing, it shows only the demo button.
- **Callback (`/callback`):** checks `state`, exchanges the code with the PKCE verifier, then goes to Now. Errors (denied consent, a user not on the allowlist) get a plain explanation and a demo link.
- **App shell (`_app` layout):** route guard in `beforeLoad`, a translucent top nav (Now, Eras, Rediscover), the account menu with sign out, and the player dock at the bottom.
- **Now (`/now?range=`):**
  - the period switch (4 weeks, 6 months, 12 months), validated with Zod;
  - top artists and top tracks, at most 20 per row;
  - a taste-drift strip with rising, constants and fading.
- **Eras (`/eras`):**
  - a vertical timeline of layers, newest on top;
  - layer thickness follows saves per month;
  - each layer shows its name, dates and defining artists' images;
  - "Play this era" plays up to 50 of its songs.
- **Era detail (`/eras/$eraId`):** the opening song, the defining artists, every song from the era as a list, and links to the previous and next eras.
- **Rediscover (`/rediscover`):** forgotten favourites grouped by artist, the save-rhythm heatmap and the decades chart.
- **Artist (`/artist/$artistId`):** artist image and name with a link to Spotify, your saved songs by them, the eras they appear in, and their unexplored discography.
- **Empty and error states:**
  - an empty library (Now still works and Eras explains why it is empty);
  - quota exceeded;
  - no Premium (the player is read-only);
  - signed out by an expired refresh token.

Client architecture follows boilerplate-vite conventions:

- feature folders `now`, `eras`, `rediscover`, `artist`, `player` and `auth`;
- one service per Spotify resource, each with endpoints, requests, Zod schemas, query keys, hooks, and MSW handlers and factories;
- the access token in memory (Zustand) and the refresh token in `localStorage`;
- route guards that read auth from router context.

## Player

- **Engines:** one `PlaybackEngine` interface with three implementations. The UI reads only a Zustand player store.
  - `ConnectEngine` controls the user's active Spotify device and polls `GET /me/player` every 5 seconds while the tab is visible.
  - `WebPlaybackEngine` loads the SDK and registers a "Strata" device in the browser. It is used when the user picks it in the device picker.
  - `DemoEngine` runs a simulated clock with no audio.
- **Mini player:** a translucent pill at the bottom showing artwork, title, artist and play/pause. Tapping it or dragging it up opens the now-playing sheet.
- **Now-playing sheet:**
  - the artwork's container is a shared layout element, so the artwork moves and scales as a whole, at 8 px corners, never cropped, blurred or covered;
  - behind it, an ambient field of three radial gradients sampled from the artwork drifts on a cycle of 20 seconds or more;
  - below it are a scrubbable progress line, controls, the device picker (a Base UI popover), the like button, the full Spotify logo and a "Play on Spotify" link.
  - The sheet drags down to dismiss, with velocity projection.
- **Controls:**
  - play/pause is primary;
  - previous, next, seek, shuffle and repeat honour `actions.disallows` and show disabled states.
- **Keyboard:** space toggles play/pause and the arrow keys seek. Keyboard actions never animate.
- **Fallbacks:** if `i.scdn.co` artwork can't be read into a canvas because of CORS, the ambient field falls back to flat ink.

## Motion language

The theme is sediment: things settle into place.

- **Springs:** critically damped by default (`{ type: "spring", bounce: 0, duration: 0.4 }`). Bounce (0.15) only after a gesture with momentum, such as dismissing the sheet with a flick.
- **CSS easing:** `cubic-bezier(0.23, 1, 0.32, 1)` for UI, `cubic-bezier(0.32, 0.72, 0, 1)` for the sheet. UI transitions stay under 300 ms, and only `transform` and `opacity` animate.
- **Entrances:** a 40 ms stagger with 8 px and opacity, once per view.
- **Period switch on Now:** a layout animation, because the change in rank is the information.
- **Eras:**
  - layers compress slightly as they scroll past the top, using `useScroll` with transforms only;
  - a layer expands into its detail page through a shared-element transition, and returns along the same path;
  - numbers count up only on first view.
- **Pressables:** `scale(0.97)` on pointer-down. Hover effects only under `(hover: hover) and (pointer: fine)`.
- **Reduced motion** (`MotionConfig reducedMotion="user"` plus CSS media queries):
  - movement becomes 150 ms cross-fades;
  - no scroll-linked transforms and no count-up;
  - the ambient field is static.
- **Reduced transparency:** translucent surfaces become solid.

## Non-functional basics

- **Tests:**
  - Vitest unit tests for every derived model, the PKCE helpers, token refresh (single flight), the 429 handling and the library sync stop condition;
  - service tests against MSW;
  - Playwright end-to-end tests on the demo: landing → demo → Now → switch period → Eras → era detail → play → open the sheet → dismiss.
- **CI:** GitHub Actions running install, type-check, lint (Biome and ESLint), unit tests, build and the Playwright demo flow. Dependabot for npm and Actions.
- **Errors and limits:**
  - one error boundary per route;
  - typed errors for 401 (re-auth), 403 (not on the allowlist, or Premium required), 404 and 429 (rate limit with `Retry-After`, or quota);
  - no polling outside the player, which polls only while the tab is visible.
- **Security:** no secret anywhere. PKCE with `state`. A strict Content Security Policy in `vercel.json` that allows only Spotify's API, accounts, SDK and image hosts.
- **Accessibility:**
  - every chart has a text equivalent;
  - the timeline is a list of links;
  - visible focus;
  - the player is fully keyboard operable;
  - contrast holds on ink;
  - no horizontal scroll at 375 px.
- **Deploy:** Vercel static build with SPA rewrites. The README documents the Spotify Dashboard steps: create an app, enable Web API and Web Playback SDK, add the two redirect URIs, add users under User Management, and copy the Client ID.

## Fixes the current code needs

Every item below disappears with the rebuild. They are listed so the PR history explains why the old code goes.

1. **The redirect URI no longer works.** Since 2025-11-27 Spotify rejects `localhost` redirect URIs and HTTP URIs other than loopback IPs, so `http://localhost:3000/auth/callback` fails at the consent screen.
2. **The server needs a client secret it shouldn't need.** A secret already leaked into this repo's history and is being rotated. PKCE removes the secret and the server entirely.
3. **The callback never finishes the flow.** It returns the raw authorization code as JSON and never exchanges it for tokens.
4. **The callback ignores `state`.** It generates `state` but never checks it, which leaves the flow open to CSRF.
5. **The missing-code error is overwritten.** It sets status 400 and then 200, because there is no `return` after the error branch.
6. **Wrong scopes.** It requests `playlist-modify-*`, but none of the read scopes this app needs.
7. **Dead code that doesn't type-check.** `UserController.ts` and `routes/UserRoutes.ts` are never mounted:
   - `UserRoutes` uses an undefined `code`;
   - `UserController` imports `axios`, which isn't a dependency, and builds a malformed `Basic` header.
   - `ts-node-dev --transpile-only` hides these errors.
8. **Outdated dependencies:**
   - `spotify-web-api-node` hasn't been released since 2021;
   - the `querystring` npm package is deprecated;
   - the client is an untouched Create React App on React 17 and `react-scripts` 4, which doesn't build on Node later than 16.
9. **No project infrastructure:** both packages are named `spotify-web-api`, they use Yarn lockfiles, and there are no tests, CI, LICENSE or Node pin.
10. **The README describes the old server.** It is rewritten in slice 9, keeping its sections: Features, Tech Stack, Getting Started, Project Structure, Context.

## Slices

Each slice is one PR, merged before the next starts. Estimates are focused days.

### 1. Baseline: rebuild on boilerplate-vite (1 day)

Delete `client/` and `server/`; bring in the current boilerplate-vite `main` at the repo root and drop its example services, form helpers and shadcn leftovers. Add the design tokens, fonts and dark base styles, the app shell, and a static landing page. Rename the package, add the MIT license, a Node pin, CI and Dependabot. Vite serves on `127.0.0.1:5173`.

**Done when:** a fresh clone passes `pnpm install`, `type-check`, `lint`, `test` and `build`; the landing page renders at `http://127.0.0.1:5173` in the brand identity; CI is green on the PR.

### 2. Demo data and PKCE auth (1½ days)

The seeded demo fixtures and MSW handlers for every endpoint in the table above, with MSW enabled in production for demo mode only. PKCE sign-in, callback with `state` check, refresh, sign out, route guards, and the demo badge. The Spotify HTTP client with the 401, 429 and quota handling.

**Done when:**
- "Explore the demo" reaches an authenticated shell with no env set.
- With a Client ID in `.env.local`, the owner signs in, reloads and stays signed in, then signs out.
- A non-allowlisted account gets the explanatory error.
- Unit tests cover PKCE, single-flight refresh and `Retry-After`.

### 3. Deploy the walking skeleton (½ day)

Vercel project, SPA rewrites, the CSP, the production redirect URI in the Spotify Dashboard (done by the owner), and README deploy notes.

**Done when:** the public URL opens the demo in one click; the owner can sign in on the public URL; pushing `main` redeploys automatically.

### 4. Data layer and library sync (1 day)

Services for `me`, `top`, `library`, `artists`, `albums`, `player` and `recently-played`; the IndexedDB-persisted query cache; incremental library sync with the progress UI and the 10,000-song cap.

**Done when:**
- A second visit renders from the cache with no library requests beyond the first page.
- Tests cover the sync stop condition, the cap and the resume after a failed page.
- The progress UI is visible during a first sync in the demo.

### 5. Now and taste drift (1 day)

`tasteDrift` test-first, the period switch bound to `?range=`, top artists and tracks rows, the drift strip, and the attribution and link-back rules.

**Done when:**
- Switching periods animates rank changes, or cross-fades under reduced motion.
- Every artwork and title links to Spotify.
- No row has more than 20 items.
- Empty top lists show an empty state.

### 6. Eras (2 days)

`buildEras` test-first against planted fixtures, the timeline, the era detail page, the shared-element transition both ways, and artist enrichment for era-defining artists.

**Done when:**
- The demo shows the planted eras with correct dates and names.
- Unit tests cover a single-era library, a tiny library, gaps of several months, and the 12-era cap.
- Scrolling the timeline holds 60 fps in Chrome's performance panel on the demo.
- Reduced motion removes the scroll-linked transforms.

### 7. Rediscover and artist pages (1 day)

`forgottenFavourites`, `unexploredDiscography`, `saveRhythm` and `decades` test-first; the Rediscover page; the Artist page.

**Done when:** each function has unit tests including empty input; the heatmap and the decades chart have text equivalents; the Artist page lists only releases absent from the library, verified against the demo fixtures.

### 8. Player (2 days)

The three engines and the player store, the mini player, the now-playing sheet with drag to dismiss and velocity projection, the device picker, the like button, "Play this era", keyboard shortcuts, the ambient field, and the disabled states from `actions.disallows`.

**Done when:**
- In the demo, play from any track row, the mini player and the sheet all work.
- With the owner's Premium account, Connect controls the phone or desktop app, and the browser device plays audio through the Web Playback SDK.
- A non-Premium session shows read-only controls.
- Only `transform` and `opacity` animate.
- The sheet is keyboard operable and returns focus on close.

### 9. Polish, docs and launch (1 day)

Accessibility pass (focus, contrast, 375 px, reduced motion and transparency), error states, Playwright demo flow in CI, README rewrite with screenshots and a GIF, the GitHub description and topics.

**Done when:**
- Every "Done means" item in the decisions table holds.
- Lighthouse accessibility is 95 or higher on Now and Eras.
- A reviewer can go from the README to the live demo in one click.

## Risks

- **Development Mode caps real use at 5 accounts.** Visitors see only the demo, so the demo has to be as convincing as a real library. Plant the eras and drift deliberately in the fixtures.
- **Spotify keeps tightening the API.** It removed endpoints in November 2024 and in February 2026. Anything not on the [February 2026 list of available endpoints](https://developer.spotify.com/documentation/web-api/references/changes/february-2026) is avoided. Re-check the changelog before each slice that adds an endpoint.
- **The Web Playback SDK in Development Mode is unverified.** It should work with the owner's Premium account; slice 8 checks it first, and Connect plus demo remain if it doesn't.
- **Artwork colour sampling depends on CORS.** If `i.scdn.co` doesn't send CORS headers, the ambient field stays flat ink (first item on the cut line).
- **Large libraries are slow and spend quota on the first sync.** Quota is shared across all of a developer's Development Mode apps. Incremental sync, the 10,000-song cap and visible progress keep it bounded.
- **The era algorithm may produce eras that feel arbitrary on real data.** Tune thresholds against the owner's own library in slice 6, not only against fixtures.
