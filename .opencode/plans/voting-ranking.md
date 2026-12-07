# Plan: Round Voting & Ranking

## Objective

During the Voting round state, let every group member listen to the round's songs and rank all songs **except their own submission**. Persist each voter's ranking so it survives reload and feeds future results.

## UX pattern (requested)

Voting is a mode toggle on the existing playlist, not a separate page:

1. In the Voting state the current-round card shows the (currently inert) **Vote** button.
2. Pressing **Vote** switches the playlist into **ranking mode**:
   - Rows become grabbable/draggable (touch-and-grab) and show a **rank number** plus a **drag handle** icon as the "you can move me" affordance.
   - Playback still works: each row keeps its play/pause control so a voter can audition songs while ranking. Dragging is bound to the handle (and/or a long-press/distance constraint) so tapping a row still plays it and the list still scrolls on touch.
   - The **Vote** button changes color and shows an **X / Cancel** to exit ranking mode without saving.
   - A **Submit** button appears that locks in the current order.
3. Submitting persists the ranking and returns the playlist to normal (read-only) view, with a short "Rankings saved" confirmation.

## Requirements

1. Eligibility: **all group members** may rank, but a member's own submitted song is **excluded** from their ranking list. A member who did not submit ranks every song. Non-members get no voting UI (existing access rules).
2. Persist rankings per (voter, round). Each rank is stored. Re-ranking replaces the voter's previous ranking for that round.
3. Drag & drop uses **@dnd-kit/core + @dnd-kit/sortable** (already installed; React 19 + touch compatible).
4. Playback is unaffected by reordering — audio keeps playing the same track when the list order changes.
5. Enforce the voting gate server-side in the action (membership + round in Voting + submitted set matches the round's songs minus the voter's own), per Core rules 1/2.
6. Keep DB access in `src/app/lib/`; actions in `src/app/actions/`; Zod schemas in `lib/form-schemas.ts`.

## Existing architecture (verified)

- `SongPlaylist` (client) hoists a single SoundCloud iframe; rows keyed by `submissionId`; `use-soundcloud-widget.ts` loads the Widget API once. Components: `song-playlist.tsx`, `playlist-track.tsx`, `playlist-controls.tsx`, `playlist-seek-bar.tsx`, `use-soundcloud-metadata.ts`.
- `helpers.ts` exports `RoundState` / `getRoundState(round)` (Submitting/Voting/Finished from deadlines).
- `lib/submissions.ts`: `getSubmissionsByRoundId` (returns `SongWithSubmitter[]`), `getSongSubmissionByRoundAndUser`, `upsertSongSubmission`.
- `lib/rounds.ts`: `getRoundById`. `lib/groups.ts`: `isUserMemberOfGroup`, `getGroupById`.
- Action pattern (`actions/submissions.ts`): Zod parse → `getCurrentUser()` → load round → membership check → state gate → write → `redirect`.
- `groups/[id]/page.tsx` already renders a **Vote** `Button` (currently inert) during `RoundState.Voting`, plus a `SongPlaylist` with `revealNames={false}`.
- Drizzle/SQLite via `getDb()`; migrations via `npm run db:generate` (latest: 0009).
- `@dnd-kit/core@6.3.1`, `@dnd-kit/sortable@10.0.0`, `@dnd-kit/utilities@3.2.2` are in `package.json` but unused so far.

## Steps

1. **Schema**: add a `songRankings` table to `lib/schema.ts`:
   - columns: `submissionId` (FK songSubmissions, cascade), `userId` (FK users, cascade), `roundId` (FK rounds, cascade), `rank` (int ≥ 1), `createdAt` default now.
   - constraints: PK `(userId, roundId, rank)`; unique `(userId, roundId, submissionId)`; check `rank > 0`.
   - export `SongRanking` / `NewSongRanking` types. Run `npm run db:generate` then `npm run db:migrate`.
2. **lib/rankings.ts**:
   - `getRankingByRoundAndUser(roundId, userId): Promise<string[]>` — ordered `submissionId`s (order by `rank`).
   - `saveRanking({ roundId, userId, submissionIds }): Promise<void>` — delete existing rows for (round,user) then insert the ordered ids in one transaction.
3. **form-schemas.ts**: add `SaveRankingFormSchema` = `{ roundId: z.uuid(), submissionIds: z.array(z.uuid()).min(1) }`; extend `FormState.errors` with `submissionIds?: string[]`.
4. **actions/rankings.ts** → `saveRankingAction(previousState, formData)`:
   - Zod parse; `getCurrentUser()`; `getRoundById`; `notFound()` if round missing or user not a member.
   - Gate: `getRoundState(round) === RoundState.Voting`.
   - Load the round's submissions; compute the eligible set (all submissions **minus the voter's own**); verify the submitted `submissionIds` set equals the eligible set exactly (no missing/extra/own song).
   - `saveRanking(...)`; return success state (no redirect — user stays to see confirmation). On validation failure return `{ errors: { submissionIds: [...] } }`.
5. **UI — ranking mode in the playlist**:
   - Add a client wrapper (e.g. `vote-playlist.tsx`) used by `groups/[id]/page.tsx` during Voting. It owns: `isRanking` state, the working order (local copy of submission ids), and the dnd-kit `DndContext` + `SortableContext` (verticalListSortingStrategy, closestCenter).
   - Sensors: `PointerSensor`/`TouchSensor` with an **activation constraint** (distance or delay) so vertical scrolling still works; `KeyboardSensor` for accessibility. Attach drag listeners to a **drag handle** in each row (not the whole row) so the row's play button and tap-to-play remain usable on touch.
   - Row affordances: show the current **rank number** and a **DragIndicator** handle; cursor `grab`/`grabbing`.
   - **Playback preserved**: keep the existing single-iframe `SongPlaylist` playback engine. Reordering changes only the display order; because the widget loads by `songUrl` (not index), audio continues on the same track. Map row identity by `submissionId` and keep `currentIndex`/next-prev logic keyed to the stable song list, not the visual order.
   - **Vote button toggle**: during Voting the Vote button becomes the mode switch — normal state "Vote"; while ranking it changes color (e.g. `color="secondary"`) and shows a **Close/Cancel** icon, exiting ranking mode and discarding unsaved changes.
   - **Submit button**: appears only while ranking; calls `saveRankingAction` via `useActionState`/form; on success shows "Rankings saved" and exits ranking mode.
   - Non-voting members / Finished state: render the existing read-only `SongPlaylist` (no ranking UI).
6. **Wire into `groups/[id]/page.tsx`**: replace the inert Vote `Button` with the new voting flow; pass `roundId`, the voter's `userId`, the eligible `songs` (already fetched via `getSubmissionsByRoundId`), and the voter's own `submissionId` (via `getSongSubmissionByRoundAndUser`) so it can be excluded client-side and re-validated server-side. Prefetch the saved ranking to seed the list.
7. **Tests**:
   - Unit: `lib/rankings.test.ts` (save replaces prior ranking, ordering, exclusion) and `actions/rankings.test.ts` gates (non-member → notFound, wrong state, submitted-set mismatch incl. own song).
   - Component: ranking-mode toggle, drag reorder updates order, submit calls the action, playback control still reachable.
   - E2E (`e2e/`): member submits, another member ranks excluding their own song, reload persists ranking, re-rank replaces it; cleanup order per Core rule 9 (rankings → submissions → rounds → memberships → groups → users).
8. **Verify**: `npm run lint`, `npm run typecheck`, `npm test`, targeted e2e.

## Acceptance criteria

- Every group member can rank during Voting; their own song is excluded from their list (enforced client + server).
- Rankings persist across reloads; re-submitting replaces the prior ranking.
- Drag & drop works with mouse and touch; keyboard fallback exists; list still scrolls on touch.
- Audio playback continues unaffected while reordering.
- Vote button toggles ranking mode (color + X/cancel); Submit appears only in ranking mode and locks in votes.
- lint/typecheck/tests pass.

## Risks / unresolved

- **dnd-kit + React 19**: versions are already pinned; verify `useSortable`/`DndContext` behave under React 19 during implementation. If issues arise, adjust sensor activation constraints.
- **Playback vs reorder**: confirm the shared iframe/`currentIndex` logic is index-stable; if next/prev misbehaves after reorder, key navigation to a stable ordering rather than visual order.
- **Choice policy** (who picks the next round) remains undecided per AGENTS.md — out of scope; ranking persistence is forward-compatible with any policy.
- **Tie-breaking / weighted scoring / results screen**: out of scope here; rankings persistence is what this plan covers. Results scoring was later implemented separately in `results-next-round.md` using Borda points derived from these stored ranks.
- **Whether a submitter sees their own song at all**: excluded from ranking per the decision; recommend hiding it from the ranking list entirely to avoid confusion (confirm during implementation).
