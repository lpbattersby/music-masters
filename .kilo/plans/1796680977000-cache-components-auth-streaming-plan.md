# Cache Components Auth Streaming Plan

## Objective

Refactor the `(app)` segment to the modern Next.js 16 Cache Components authentication pattern so authenticated routes no longer block prerendering with `blocking-prerender-dynamic`.

## Requirements

- Remove `connection()` from `dal.ts` (the only call in `src/`).
- Add `use cache: private` to `getCurrentUser` so session reads are cached per-request.
- Refactor `(app)/layout.tsx` to a sync layout with a `<Suspense>`-wrapped async `AppBarWithUser` component.
- Add `loading.tsx` to `(app)/profile/` and `(app)/groups/[id]/rounds/[roundId]/` (currently missing).
- Update `dal.test.ts` (remove `next/server` mock) and `pages.test.tsx` (AppLayout no longer awaited).
- All tests pass (23 files / 130 tests baseline).

## Existing Architecture

- `dal.ts`: `readSession = cache(async () => { await connection(); return getSession(); })` — the `connection()` call is the root cause of the prerendering block.
- `(app)/layout.tsx`: top-level `await getCurrentUser()` holds the whole segment behind the request.
- `dashboard/loading.tsx` and `groups/[id]/loading.tsx` exist; `profile/` and `rounds/[roundId]/` have none.
- `dal.test.ts` mocks `next/server` with `{ connection: vi.fn() }` — no longer needed.
- `pages.test.tsx` calls `await AppLayout(...)` — layout becomes sync, so no await needed.

## Steps

1. **`dal.ts`**: Remove `import { connection } from "next/server"` and `await connection()` from `readSession`. Add `'use cache: private'` directive at the top of `getCurrentUser`.
2. **`(app)/layout.tsx`**: Make layout sync. Add inline async `AppBarWithUser` Server Component that calls `getCurrentUser()` and renders `<MMAppBar>`. Wrap in `<Suspense>`.
3. **`profile/loading.tsx`**: Add `<p role="status">Loading profile...</p>`.
4. **`rounds/[roundId]/loading.tsx`**: Add `<p role="status">Loading round results...</p>`.
5. **`dal.test.ts`**: Remove `vi.mock("next/server", ...)` line.
6. **`pages.test.tsx`**: Change `await AppLayout(...)` to `AppLayout(...)` (sync). Update assertions to use `findByRole` where needed.
7. Run `npm run format && npm run lint && npm run typecheck && npm test`.

## Acceptance Criteria

- No `connection()` calls in `src/`.
- `getCurrentUser` has `'use cache: private'` directive.
- `(app)/layout.tsx` is sync with `<Suspense>` boundary.
- `profile/` and `rounds/[roundId]/` have `loading.tsx`.
- All tests pass.

## Tests

- `npm test` — 23 files / 130 tests (baseline).
- `npm run lint` — ESLint + Prettier.
- `npm run typecheck` — TypeScript.

## Risks / Unresolved Decisions

- `use cache: private` under vitest is a no-op string literal (no Next.js compiler), so existing tests keep working.
- `getCurrentUserGroup` left uncached for now (its DB reads run at request time; calling cached `getCurrentUser` from an uncached function works).
- AppBar Suspense fallback: using `null` (minimal) to avoid layout shift concerns.

## Follow-up: blocking-prerender-current-time fix

### Problem

`Route "/groups/[id]": Next.js encountered the unstable value \`new Date()\` while prerendering.` (`blocking-prerender-current-time`). Stack: `getRoundState (src/app/lib/helpers.ts:20)`←`GroupPage (src/app/(app)/groups/[id]/page.tsx:44)`. `getRoundState`/`findDeadline`default to`new Date()`, which gets captured into the static shell during prerender.

### Decision

Use `await io()` from `next/cache` (Next 16.3.0+, recommended over `connection()` because it does not block prefetches) inside an **async child component wrapped in `<Suspense>`**. Convert the two page components from `export default async function` to a sync wrapper that renders `<Suspense>` around an async `…PageContent` child which starts with `await io()`. `io()` suspends during prerender so the fallback ships in the static shell and the content (with fresh `new Date()`) renders at request time.

Rejected alternatives: `use cache` (wrong caching semantics — round state must be fresh), `use client` (server time required per AGENTS.md rule 5), bare `io()`/`connection()` in the page component with no Suspense boundary (would risk reintroducing `blocking-prerender-dynamic`).

### Scope

Only the two pages need changes. `src/app/actions/{submissions,rounds,rankings}.ts` are Server Actions (run at request time) and `src/app/lib/helpers.test.ts` passes explicit dates — both left untouched. `helpers.ts` left unchanged (callers provide the IO boundary).

### Steps

1. `groups/[id]/page.tsx`: add `import { Suspense, type ReactNode } from "react";` and `import { io } from "next/cache";`. Split `GroupPage` into a sync wrapper returning `<Suspense fallback={<p>Loading group...</p>}><GroupPageContent params={params} /></Suspense>` plus `async function GroupPageContent` starting with `await io(); const { id } = await params;`.
2. `groups/[id]/rounds/[roundId]/page.tsx`: add `import { Suspense } from "react";` and `import { io } from "next/cache";`. Split `RoundResultsPage` into a sync wrapper with `<Suspense fallback={<p>Loading round results...</p>}>` + async `RoundResultsPageContent` starting with `await io(); const { id, roundId } = await params;` (keeping the two `notFound()` calls inside the child).
3. Run `npm run format && npm run lint && npm run typecheck && npm test` and re-check `npm run dev` for remaining validation errors.

### Acceptance Criteria

- No `blocking-prerender-current-time` error on `/groups/[id]` or `/groups/[id]/rounds/[roundId]`.
- Both pages render fresh server time at request time via the `io()` boundary.
- All tests pass (23 files / 130 tests).

## Follow-ups applied (2026-12-10)

1. `AGENTS.md`: added core rule 11 documenting the two page shapes — wall-clock-time content (`getRoundState`, `findDeadline`, `formatRelativeTime`) must render inside a `<Suspense>`-wrapped async child whose first statement is `await io()`; pages that only await async DB reads stay plain async components. Prefer `io()` over deprecated `connection()`.
2. `e2e/results.journey.spec.ts`: added test "non-finished and missing rounds show the not-found page" — asserts the default not-found text ("This page could not be found.") for (a) an existing round still in Submitting state and (b) a non-existent round UUID. Asserts visible text rather than HTTP status because PPR streams the shell before `notFound()` resolves.

Verification: `npm run format`, `npm run lint`, `npm run typecheck`, `npm test` (23 files / 130 tests) all pass; `npx playwright test e2e/results.journey.spec.ts` — 2 passed.
