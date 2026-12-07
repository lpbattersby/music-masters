# Plan: Round Results & Create Next Round

## Objective

For a **Finished** round, show an aggregated results view (ranked songs with Borda points, vote counts, and per-song voter detail, plus the winner) on a dedicated per-round page, and let the **eligible chooser** create the next round from that page. Past rounds stay reachable from the group page.

## Scoring revision (Borda points)

- `rank` stays the only persisted scoring value; points are derived at read time (no schema change, no points column).
- Borda: a voter's rank 1 earns `N` points, rank 2 earns `N-1`, etc., where `N` is that voter's ranked count in the round; totals are summed across voters.
- `getResultsByRoundId` computes this in TypeScript (`getVotesByRoundId` + per-user ranked counts) because a window function over `GROUP BY` picks arbitrary rows in SQLite.
- Ordering: `points DESC`, then `voteCount DESC`, then `submissionId ASC`. Unranked submissions get `points 0`/`voteCount 0` and sort last.
- `getRoundChooser` unchanged: winner = first result with `voteCount > 0`; group-owner fallback when nobody ranked.
- Results page shows each song as an expandable accordion (`round-results-list.tsx`, client component) listing voters and their ordinal rank ("Bob: 1st"); maps are converted with `Object.fromEntries` for the RSC boundary.
- The `voteCount` tie-break is not unit-tested (any added ranking row cascades through Borda totals); it stays in the sort comparator.

## Decided policy

- **Chooser = winner of the previous round**: submitter of the best-aggregate-ranked submission.
- Aggregation (one grouped query, Core rule 8 style): per submission `AVG(rank)` + `COUNT(rank)` over `song_rankings`, joined to `song_submissions` + `users`; zero-vote submissions included via `LEFT JOIN`.
- Ordering: `AVG(rank) IS NULL ASC` (SQLite sorts NULLs first on ASC — must be explicit), then `AVG(rank) ASC`, then `COUNT(rank) DESC`, then `submission_id ASC` (deterministic tiebreak).
- **Winner** = first row with `voteCount > 0`.
- **No rankings / nobody voted** → fall back to the group **owner** as chooser (prevents deadlock).
- Ties → single deterministic winner via the tiebreaks above.
- Results page visibility: any signed-in user who can load the group (matches existing behaviour: non-members already see the playlist with revealed names). Actions stay gated server-side.
- Results page only renders for `RoundState.Finished` rounds; otherwise `notFound()`.

## Existing architecture (verified)

- `lib/rankings.ts`: only `getRankingByRoundAndUser` + `saveRanking` today.
- `lib/rounds.ts`: `getRoundsByGroupId` (ordered `roundNumber DESC` → `rounds[0]` = latest), `getRoundById`, `createRound` (computes next number in SQL).
- `lib/submissions.ts`: `getSubmissionsByRoundId` → `SongWithSubmitter[]` (`submissionId, songUrl, displayName`).
- `lib/helpers.ts`: `RoundState`, `getRoundState(round, now?)`, `findDeadline`.
- `actions/rounds.ts`: `createRoundAction` currently owner-only (`group.createdBy !== user.userId → notFound()`).
- `actions/rankings.ts`: gate pattern to mirror (`notFound()` for missing/non-member, state check).
- `groups/[id]/page.tsx`: server page; renders inert "See Results" `Button` when `roundState === Finished`; "Past Rounds" lists **all** rounds including the latest.
- `groups/[id]/round-form.tsx`: `CreateRoundForm({ group })` client form (reused for Create Next Round).
- `dialog/dialog-button.tsx`: `DialogButton` trigger wrapping `MMDialog`.
- Next.js dynamic route: `params: Promise<{ id: string; roundId: string }>` (confirmed against bundled docs).
- Unit test patterns: `lib/rankings.test.ts` (in-memory libSQL + `vi.mock("./db")`), `actions/rounds.test.ts` (mocked dal/groups/rounds + `next/navigation`).
- E2E: `src/test/fixtures.ts` (`test`, `createTestUsers`, `createTestGroups`), `e2e/song-ranking.journey.spec.ts` (login helper, lib-based seeding, `dayFromToday`).

## Steps

1. **`lib/rankings.ts`**:
   - `RoundResult` interface: `{ submissionId, songUrl, displayName, userId, averageRank: number | null, voteCount: number }`.
   - `getResultsByRoundId(roundId): Promise<RoundResult[]>` — single grouped query: `songSubmissions` innerJoin `users`, leftJoin `songRankings` on `(submissionId, roundId)` (round filter in the JOIN condition, not WHERE, so zero-vote rows survive); `WHERE songSubmissions.roundId = roundId`; `GROUP BY submissionId`; order as above.
   - `getRoundChooser(groupId, roundId): Promise<string>` — winner's `userId` from results (first row with `voteCount > 0`); fallback `getGroupById(groupId)?.createdBy ?? ""`.
2. **`actions/rounds.ts`** — chooser-based permission:
   - No rounds in group → owner only (`group.createdBy === user.userId`), else `notFound()`.
   - Latest round exists → must be `Finished` (`getRoundState`), and `user.userId` must equal `getRoundChooser(group.groupId, latestRound.roundId)`; else `notFound()`.
3. **Results page** `src/app/(app)/groups/[id]/rounds/[roundId]/page.tsx` (server component):
   - `getCurrentUserGroup(id)` + `getCurrentUser()`; `getRoundById(roundId)`; `notFound()` if round missing, wrong group, or not Finished.
   - Fetch `getResultsByRoundId(roundId)`; determine `isLatestFinished` (roundId === latest round && Finished) and `isChooser` via `getRoundChooser`.
   - Render: back link, round name/description/deadline, winner announcement, ranked list (rank, song URL, submitter, avg rank, votes) with empty states ("No submissions"; "—" + "No rankings recorded" when all voteCount 0), and for the chooser on the latest finished round a `DialogButton` "Create Next Round" wrapping `CreateRoundForm`.
4. **`groups/[id]/page.tsx`**:
   - "See Results" `Button` → `<Button component={Link} href={/groups/${id}/rounds/${latestRound.roundId}}>` when Finished.
   - "Past Rounds" list → `rounds.slice(1)` (exclude latest), each item links to its round's results page.
5. **`AGENTS.md`**: update Core rule 2 (round creation no longer owner-only) and the "chooser policy undecided" line to record the winner-chooses decision; move the results/next-round bullet from "planned" to implemented.
6. **Tests**:
   - `lib/rankings.test.ts`: ordering (avg asc, NULLs last, voteCount desc tiebreak, submissionId tiebreak), zero-vote submissions present, `getRoundChooser` winner + owner fallback.
   - `actions/rounds.test.ts`: first-round owner path, chooser path, non-chooser → notFound, latest round not Finished → notFound, missing group → notFound.
   - `e2e/results.journey.spec.ts`: seed finished round + rankings; winner sees results + Create Next Round; creating next round redirects to group page; non-chooser does not see the button; past-round link works.
7. **Verify**: `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:e2e`.

## Acceptance criteria

- Finished round's results page shows every submission with average rank + vote count, zero-vote rows last, deterministic winner.
- Winner (or owner fallback) can create the next round from the results page; everyone else gets notFound on the action.
- Group page "See Results" links to the results page; Past Rounds excludes the latest round and links to each past round's results.
- No schema changes; lint/typecheck/unit/e2e pass.

## Risks / unresolved

- SQLite `ORDER BY` NULL placement — handled with explicit `IS NULL ASC` term; unit test covers it.
- `avg()` returns float in libSQL; typed as `number | null` and rendered with rounding (1 decimal) in UI.
- Existing e2e `group.journey.spec.ts` may assert on the "See Results" button / Past Rounds content — verify and adjust if the markup change breaks selectors.

## Status (verified 2026-12-07)

All steps implemented and verified:

- `npm run typecheck` — pass.
- `npm run lint` — pass (ESLint + Prettier).
- `npm test` — 23 files / 126 tests pass (incl. `lib/rankings.test.ts` 11 tests, `actions/rounds.test.ts` 13 tests).
- `npm run test:e2e` — 13 tests pass, incl. new `e2e/results.journey.spec.ts`.

Verified findings / deviations from plan:

- **`component={Link}` on MUI `Button` is invalid in a server component** (RSC boundary: functions can't cross into client components). Fixed with `component="a"` on the "See Results" button in `groups/[id]/page.tsx`; it still renders an anchor with role `link`. (`dashboard/group-list.tsx` keeps `component={Link}` because it is `"use client"`.)
- MUI v7 `Stack` no longer accepts `alignItems` prop — use `sx={{ alignItems: "center" }}` (results page winner row).
- `getRoundChooser(groupId, roundId)` returns the chooser **for the viewed round** (its winner), not the previous round's winner; with no rankings it falls back to `group.createdBy`.
- E2E journey ordering: the non-chooser (bob) check on round two must run **before** the chooser creates round three, otherwise round two is no longer the latest round and the button is hidden for everyone.
- E2E seeding: bob ranks only alice's submission (submitters can't rank their own song in the real app), so bob's row renders the "No votes" empty state.
- "See Results" is an anchor (role `link`); the Past Rounds `Paper` has no `section` role, so it is selected via `[aria-labelledby="past-rounds-title"]`; the dialog's accessible name is the `DialogButton` `name` ("Create Next Round").

## Status (Borda revision, verified 2026-12-07)

- `npm run typecheck` — pass.
- `npm run lint` — pass (ESLint + Prettier).
- `npm test` — 23 files / 128 tests pass (incl. `lib/rankings.test.ts` 13 tests).
- `npm run test:e2e` — 13 tests pass, incl. updated `e2e/results.journey.spec.ts` with accordion expansion.

Verified findings / deviations from plan (Borda revision):

- Window-function ranking counts are wrong under `GROUP BY` in SQLite (arbitrary row per partition) — Borda points are computed in TypeScript via `getVotesByRoundId` + per-user ranked counts.
- The `voteCount` tie-break is not unit-tested: adding any ranking row changes that voter's `N` and cascades through existing Borda totals.
- E2E display names are generated ("Test User"), not the fixture variable names — assert voter detail with `${bob.displayName}: 1st`, not a literal "Bob".

## Status (results display revision, verified 2026-12-07)

Results page now shows SoundCloud thumbnail + title + artist per row (mirroring `playlist-track.tsx`) instead of raw URLs, and the winner banner is `h5` instead of `h4`.

- `formatTrackTitle(metadata, fallback)` extracted into `use-soundcloud-metadata.ts` (strips a trailing " by {artist}" suffix from oEmbed titles); `playlist-track.tsx` refactored to use it.
- `round-results-list.tsx`: new non-exported `ResultTrack` client subcomponent per row (hook can't run in the server map); rank prefix inside the title `Typography`; artist line only when known; submitter name in `text.disabled`; points•votes label moved to the right of the summary row (`"No votes"` / `"N points • M votes"`).
- New `winner-banner.tsx` client component: `EmojiEvents` + `Winner: {displayName} — {title} by {artist}` (falls back to the raw URL when oEmbed fails). Wired into `page.tsx`, replacing the inline `Stack`/`EmojiEvents` block.
- MUI is `@mui/material` v9: `.MuiAccordionSummary-content` is a `span` with `display: flex; flexGrow: 1`, so a single row `Stack` (`width: 100%`, `alignItems: center`) inside the summary works.
- No e2e changes needed: e2e uses fake SoundCloud URLs, oEmbed fails, so the UI falls back to the URL string and the existing assertions (`Winner: … — https://soundcloud.com/example/alice`, `/1\. .*example\/alice/`, `"1 point • 1 vote"`, `"No votes"`, expand-by-accessible-name) still match.

Verification: `npm run typecheck` pass; `npm run lint` pass; `npm test` 23 files / 128 tests pass; `npm run test:e2e` 13 tests pass.
