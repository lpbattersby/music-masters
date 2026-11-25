# Custom SoundCloud Playlist Component

Replaces the per-track oEmbed iframe listing in the group page Songs list with a compact playlist: a shared SoundCloud Widget API player (player bar at the bottom of the component) plus compact track rows.

## Objective

Build a client-side playlist component that:
- Lists submitted songs as compact rows (small artwork, artist/title, per-row play/pause button).
- Plays audio through one shared SoundCloud Widget API iframe (loaded via `https://w.soundcloud.com/player/api.js`), with a control bar (prev / play-pause / next) at the bottom of the component.
- Auto-advances through the list on track FINISH and stops after the last track.
- Renders rows without network success (metadata fallback), so existing E2E journeys with a fake URL keep working.

## Requirements

- Compact rows (smaller than current 166px oEmbeds): small album art, artist/song name, per-track play/pause button reflecting whether that track is currently playing.
- Bottom control panel inside the component: previous, play/pause, next.
- Audio playback via the public SoundCloud Widget API (`SC.Widget` from `https://w.soundcloud.com/player/api.js`), dynamically loaded at runtime. No SoundCloud credentials, no REST API, no server-side proxy.
- Auto-advance: on track `FINISH` load and play the next song in list order; stop after the last track (no loop).
- Per-row metadata (artist name, track title, thumbnail) fetched from `https://soundcloud.com/oembed` on the client; each row must still render (with placeholder art and track URL text) if the fetch fails or returns unusable metadata, so the existing E2E journeys (which use the fake URL `https://soundcloud.com/artist/song`) keep passing.
- Scope: the group-page Songs list (`song-playlist.tsx`) only. The `SoundCloudPlayer` in `song-submission-form.tsx`'s preview keeps its existing oEmbed iframe behaviour (see open item below).
- Preserve blind voting: the submitter's `displayName` is shown only when `revealNames` is true (round state `Finished`); otherwise the row shows a placeholder (no visible name).
- Preserve the E2E DOM contract: an `h2` heading "Songs" and a `ul` must remain direct siblings (the spec locates the list with `xpath=following-sibling::ul` from the heading), and exact-text `displayName` assertions must still work.
- Delete the dead code files `src/app/lib/soundcloud.ts` and `src/app/lib/embed.ts` (verified: zero callers in the repo).

## Existing architecture

Verified findings:

- `src/app/(app)/groups/[id]/page.tsx` (server component) renders `<SongPlaylist songs={submissions} revealNames={roundState === RoundState.Finished} />` after a `Divider`, only when `submissions.length > 0` (i.e. in Voting/Finished states). It is the **only** importer of `SongPlaylist` (grep confirmed).
- `src/app/(app)/groups/[id]/song-playlist.tsx` (client component, 46 lines) is the only file being replaced. Current DOM: `Box > CardContent (p:0) > Stack > [Typography variant="h3" component="h2" "Songs", List dense (ul) mt:2 p:0 > ListItem (column, p:0) > Stack (width 100%, p:0) > [Typography body2 (displayName or null), SoundCloudPlayer id={submissionId} url={songUrl}]]`. The h2 and ul are direct children of the Stack div — this is why the e2e `following-sibling::ul` xpath works. Returns `null` when `songs.length === 0`.
- `src/app/lib/submissions.ts`: `SongWithSubmitter = { submissionId, songUrl, displayName }`; `getSubmissionsByRoundId` orders rows by `asc(users.displayName)`.
- `src/app/ump/ump.tsx` (`SoundCloudPlayer`, 171 lines): client oEmbed player. Must remain **unchanged** — `song-submission-form.test.tsx` asserts its exact error string `"This URL is not an individual song. Submit a direct track link."` and `iframe title="SoundCloud player"`. Its oEmbed fetch pattern is the reference to reuse: `https://soundcloud.com/oembed` with `format=json`, `url`, `maxheight=166`, `maxwidth=600`, `color=A78BFA`; 10s `AbortController` timeout; parses `data.html` with `DOMParser` and extracts `iframe.src`; rejects unless hostname is `w.soundcloud.com` and the `url` search param contains `/tracks/`.
- `e2e/song-playlist.journey.spec.ts` (88 lines, two tests): "hides names during voting" (submissionDeadline `dayOffset(-1)`, votingDeadline `dayOffset(3)`) and "reveals names when round is finished" (`-3`/`-1`). Fixture `dayOffset` builds UTC `YYYY-MM-DD` dates. Flow: `/login` (Username, Password, "Confirm" button) → `/dashboard` → `page.goto(/groups/${group.groupId})`; submission created via `upsertSongSubmission` with the fake URL. Both tests assert the `ul` under heading "Songs" is visible and that `songsList.getByText(user.displayName, { exact: true })` is `not.toBeVisible()` (voting) / `toBeVisible()` (finished).
- Dead code confirmed: `src/app/lib/soundcloud.ts` (70 lines) and `src/app/lib/embed.ts` (18 lines) — no file imports either module (grep across the repo returned only the `page.tsx` → `song-playlist` import).
- `@mui/icons-material` is an established repo dependency/convention (used in 6 existing files: appbar.tsx, fab.tsx, profile-menu.tsx, page.tsx, group-list.tsx, invite-button.tsx).
- No `next/script` usage anywhere in `src/` or `e2e/` — a plain dynamic `<script>` tag in a client component (or imperative `document.createElement`) is acceptable for loading the Widget API at runtime.
- Versions: Next 16.4.5, React 19.3.1, MUI ^9.5.0, vitest ^5.1.0, Playwright ^1.65.0. No SoundCloud SDK package exists; `api.js` must be loaded dynamically at runtime.
- SoundCloud Widget API reference (from prior planning): `SC.Widget(iframeEl)` returns a widget with methods `play, pause, toggle, seekTo(ms), setVolume(0-100), next, prev, skip(i), load(url, options)`; events `READY, PLAY, PAUSE, FINISH, PLAY_PROGRESS, LOAD_PROGRESS, SEEK, ERROR`. The widget wraps an oEmbed iframe pointing at `w.soundcloud.com/player/...` (the same iframe URL the oEmbed `html` field contains). oEmbed returns only `{ html, title, author_name, thumbnail_url }` — metadata, not audio.
- Product context: the playlist only exists in Voting/Finished round states; unmount/remount of the player on round change is acceptable.

## Implementation steps

### 1. Widget API loader: `src/app/(app)/groups/[id]/soundcloud-widget.ts`

- [ ] New module exporting `loadWidgetApi(): Promise<typeof window.SC>` — idempotent loader: reuse a module-level promise if already loading/loaded; inject `<script src="https://w.soundcloud.com/player/api.js">` if `window.SC` is undefined; resolve when `window.SC` is defined (check immediately after append; the script sets `window.SC` synchronously on load). No `next/script` (no existing usage; keep it simple in a client component).
- [ ] Export the `Widget` type surface used by the component: an interface with the method/event names above (`on(event, cb)`, `off?`, `load(url)`, `play()`, `pause()`, `next()`, `prev()`, `getCurrentSound?()`) plus an event-name constant list. Keep it minimal and typed locally — no npm package.
- [ ] Optional: a `createWidget(iframeEl)` helper that constructs `window.SC.Widget(el)` and wires `READY` once.

### 2. Metadata hook or fetch: `src/app/(app)/groups/[id]/use-soundcloud-metadata.ts` (or inline in the component)

- [ ] Client-side fetch of `https://soundcloud.com/oembed?format=json&url=<encodeURIComponent(songUrl)>` with a 10s `AbortController` timeout, mirroring the validated `ump.tsx` pattern (reuse the fetch/timeout shape; keep the `w.soundcloud.com` + `/tracks/` sanity checks on any returned `data.html` so the widget iframe URL is only used when it is a real player).
- [ ] Return shape: `{ artistName: string | null; title: string | null; thumbnailUrl: string | null; playerUrl: string | null; loading: boolean }` where `playerUrl` is the extracted `iframe.src` from `data.html` (the URL to hand to the shared widget), or `null` when the URL is unusable (e2e fake URL case).
- [ ] Failure-safe: any fetch/parse error resolves to the all-`null` shape — rows must always render.
- [ ] Cache per `songUrl` in a module-level `Map` so remounts don't refetch.
- [ ] Decision: fetch on mount in each row (per-song effect) — simplest; rows are few (group members). (A single parent fetch over all songs is also viable; keep per-row for locality unless rows ever exceed ~20.)

### 3. Rewrite `src/app/(app)/groups/[id]/song-playlist.tsx`

Keep the component name, file path and props `{ songs: SongWithSubmitter[]; revealNames: boolean }` unchanged so `page.tsx` needs **zero** edits.

- [ ] Outer structure: same `Box > CardContent (p:0) > Stack` as today so layout/card styling is preserved.
- [ ] **DOM contract**: keep `Typography variant="h3" component="h2"` "Songs" and the list element as **direct siblings** inside the Stack; the list stays a MUI `List dense` (`ul`) so `following-sibling::ul` still resolves. Do **not** wrap the h2+ul pair in a nested div.
- [ ] **Control bar placement**: place the bottom control bar *after* the `List` in the Stack (or below the Stack) so it is not a sibling-`ul` ambiguity — it must not be a `ul` and must not sit between the h2 and the list.
- [ ] Row: `ListItem (p:0)` > `Stack (direction="row", alignItems="center", width="100%", p:0, spacing)` containing:
  - thumbnail: MUI `Avatar` (small, e.g. `sx={{ width: 40, height: 40 }}`) with `src={thumbnailUrl}` and a neutral fallback icon (e.g. `MusicNote` from `@mui/icons-material`) as children when `thumbnailUrl` is null.
  - `Stack` (no spacing) with artist line (`Typography variant="body2"` = `artistName ?? songUrl`) and title line (`Typography variant="body2" color="text.secondary"` = `title ?? songUrl`).
  - submitter line: `Typography variant="body2"` rendered only when `revealNames` is true — render the exact `displayName` string (no surrounding punctuation) so `getByText(displayName, { exact: true })` matches; render nothing (or a fixed placeholder like "Anonymous") when false. The placeholder must not collide with any real name in tests; the voting e2e asserts invisibility of the name text only.
  - per-row play/pause `IconButton` (`PlayArrow` / `Pause` icon) at the row end, `aria-label` "Play <title-or-url>" / "Pause <title-or-url>", shown/hidden per current track state (button reflects whether *this* track is the current one and whether it is playing).
- [ ] **Shared player**: one hidden `iframe` (e.g. `sx={{ position: "absolute", width: 1, height: 1, border: 0 }}` or `display: none`-safe: note that `display:none` can block audio in some browsers — prefer visually-hidden with `position: absolute; left: -9999px`) whose `src` is set to the current track's `playerUrl` (falls back to `songUrl` — the widget API accepts track URLs directly). Create the widget once on mount via the loader; keep the widget instance in a ref.
- [ ] **State**: `currentIndex: number | null`, `isPlaying: boolean`, `ready: boolean` (widget `READY` fired for the current load). Track identity is by index into `songs` (list order is stable from `asc(displayName)`).
- [ ] **Control logic** (gated on `ready`; getters are async callbacks — use `getCurrentSound` / event state where available, but the index-based model keeps this simple):
  - `playIndex(i)`: `widget.load(songs[i].songUrl)` → on `READY`/`LOAD_PROGRESS 100` call `widget.play()`; set `currentIndex = i`, `isPlaying = true`.
  - Per-row button: if `currentIndex === i` → toggle `play`/`pause`; otherwise `playIndex(i)`.
  - Bottom bar: previous (`i-1`, clamp at 0), play/pause (toggle when a track is current, else start at index 0), next (`i+1`, clamp at last). Disable prev at 0 and next at last.
  - `FINISH` listener: if `currentIndex` is the last index → set `isPlaying = false` (stop); otherwise `playIndex(currentIndex + 1)`.
  - `PLAY`/`PAUSE` listeners: sync `isPlaying`.
  - `ERROR` listener: set `isPlaying = false` (optionally surface a small MUI `Alert`/linear progress; keep minimal).
  - Cleanup on unmount: `widget.pause()` / remove listeners.
- [ ] **Auto-advance edge**: a `load()` call re-fires `READY`; ensure `FINISH` from the previous track cannot advance twice (guard with the current index at event time).
- [ ] `songs.length === 0` → return `null` (unchanged).

### 4. Delete dead code

- [ ] Delete `src/app/lib/soundcloud.ts` (70 lines, zero callers).
- [ ] Delete `src/app/lib/embed.ts` (18 lines, zero callers).

### 5. Verify no other references

- [ ] Grep for `soundcloud` and `embed` imports across `src/` to confirm only `ump.tsx` (kept) and the new files remain.

## Acceptance criteria

1. Group page (Voting or Finished state, ≥1 submission) shows a "Songs" heading, compact rows (thumbnail, artist/title, submitter name when revealed, per-row play/pause), and a bottom control bar (prev / play-pause / next).
2. Rows render fully with the fake URL `https://soundcloud.com/artist/song` (no oEmbed success): placeholder avatar, the URL as fallback text, and play buttons present but playback is a no-op or benign error (no crash, no unhandled promise rejection).
3. For real track URLs, selecting a row plays it through the single shared widget; the row button and bottom play/pause reflect play state; next/prev navigate; the playlist auto-advances on finish and stops after the last track.
4. Blind voting preserved: with `revealNames=false`, no `displayName` text is present in the list DOM; with `revealNames=true`, it is present exactly (e2e `getByText(displayName, { exact: true })`).
5. Existing e2e spec `e2e/song-playlist.journey.spec.ts` passes **unmodified** (h2 + `ul` direct-sibling contract intact).
6. `song-submission-form.test.tsx` passes unmodified (`ump.tsx` untouched).
7. `src/app/lib/soundcloud.ts` and `src/app/lib/embed.ts` are deleted; no dangling imports.
8. `npm run lint`, `npm run typecheck`, `npm test`, `npm run test:e2e` all pass.

## Testing

- E2E (primary, must pass unmodified): `npm run test:e2e` — the two `song-playlist.journey.spec.ts` tests exercise DOM contract + blind voting with the fake URL.
- Unit (optional but recommended): a vitest/jsdom test colocated at `src/app/(app)/groups/[id]/song-playlist.test.tsx` (matches the `song-submission-form.test.tsx` convention) with `window.SC` stubbed: a fake widget object capturing `load/play/pause/next/prev` calls and an `on(event, cb)` that stores callbacks; assert (a) rows render from fake-URL songs without fetch success, (b) clicking a row calls `load` with its URL and `play`, (c) `FINISH` on the last index does not call `load` again, (d) `FINISH` mid-list advances to the next URL, (e) prev/next clamp at the boundaries, (f) `revealNames` toggles the exact name text.
- oEmbed metadata fetch: covered indirectly by the fake-URL rows; if unit-testing it, stub `global.fetch` returning the standard oEmbed JSON and assert the extracted `author_name`/`title`/`thumbnail_url` and the `iframe.src` → `playerUrl`.
- `npm run lint` and `npm run typecheck` after changes.

## Risks and decisions

- **Risk: hidden iframe with `display: none` may block audio in some browsers.** Mitigation: use a visually-hidden but laid-out iframe (absolute, offscreen, 1px) rather than `display: none`.
- **Risk: Widget `load()` fires `READY` again and event listeners must survive across loads.** `SC.Widget(iframeEl)` is created once against the persistent iframe element; per the API, listeners persist across `load` calls. Guard double-advance on `FINISH` with an index snapshot.
- **Risk: e2e runs with no real SoundCloud responses.** The fake URL makes oEmbed fail/return nothing; the component must not await metadata before rendering (render immediately with fallbacks) and must not let the widget loader error crash the page (the `api.js` script load in the e2e environment may also fail — the loader must resolve or time out without throwing into React; wrap in a `catch` that leaves `ready=false`).
- **Risk: `api.js` load failure (offline/CI).** The player simply stays disabled; rows and names still render — satisfies the e2e contract.
- **Decision (resolved during planning):** interaction model is per-row play/pause buttons **and** a bottom control bar (prev/play-pause/next) — not one or the other.
- **Decision (resolved):** single shared widget iframe for all rows; no per-track iframes.
- **Decision (resolved):** delete `src/app/lib/soundcloud.ts` and `src/app/lib/embed.ts` (dead code, zero callers).
- **Decision (resolved):** keep the component name/props so `page.tsx` is untouched; do not introduce `next/script`.
- **Open item (out of scope):** `song-submission-form.tsx`'s `SoundCloudPlayer` preview keeps the old oEmbed iframe. Optionally refactor it later to reuse the new metadata loader; not required for this feature.
- **Assumption:** list order (`asc(displayName)`) is stable for the lifetime of the component mount, so index-based track identity is safe.
- **Assumption:** SoundCloud's public `w.soundcloud.com/player/api.js` endpoint remains available and unauthenticated (it is the same endpoint the oEmbed iframe loads).
