# Profile Edit: Avatar Upload + Initials Fallback

## Objective

Add a profile edit screen (`/profile`) where a user can change their display name and upload an avatar, and show the avatar (or initials fallback) on the app bar profile menu button.

## Decisions (confirmed)

- **Storage**: resized JPEG data URL (~256×256, client-side canvas resize) in a new nullable `users.avatar` text column. No file infra.
- **Display scope**: app bar profile menu button + `/profile` page only. Group/member/result pages are out of scope.
- **Avatar removal**: out of scope for this change (upload replaces existing avatar).
- **Editing display name**: included on the same form.

## Current state / cleanup

The previous attempt was reverted, but **untracked leftovers remain and break typecheck** (they reference a schema column, `UpdateProfileFormSchema`, and `updateProfile` that no longer exist). Step 1 is to delete them:

- `drizzle/0011_puzzling_jamie_braddock.sql`
- `drizzle/meta/0011_snapshot.json`
- `src/app/(app)/profile/` (page.tsx, profile-form.tsx)
- `src/app/actions/profile.ts`
- `src/app/components/user-avatar.tsx`

Do not hand-write the replacement migration; regenerate after the schema change.

## Tasks

1. **Clean up leftovers** listed above (`rm` the untracked files/dirs).

2. **Schema** (`src/app/lib/schema.ts`): add `avatar: text("avatar")` (nullable) to `users`. Run `npm run db:generate` (produces a fresh `0011_*` migration) and `npm run db:migrate`. Do not hand-edit migration metadata.

3. **Query** (`src/app/lib/users.ts`): add
   `updateProfile(userId, { displayName, avatar })` using `db.update(users).set(...).where(eq(users.userId, userId)).returning()`.

4. **Form schema** (`src/app/lib/form-schemas.ts`):
   - `UpdateProfileFormSchema`: `displayName` (trim, min 2, same error style as signup), `avatar` (nullable/empty-string → null; when present must match `data:image/(jpeg|png|webp);base64,` prefix and be ≤ 200,000 chars — guards the 1MB server-action body limit and keeps rows small).
   - Add `avatar?: string[]` to the `FormState` errors union.

5. **Server action** (`src/app/actions/profile.ts`, new): `updateProfileAction(previousState, formData)` following the `submitSongAction` pattern:
   - `getCurrentUser()` first (auth), parse `FormData` with `UpdateProfileFormSchema`, return `fieldErrors` on failure.
   - Call `updateProfile`, then `revalidatePath("/profile")` and `revalidatePath("/dashboard")`, `redirect("/dashboard")`.

6. **DAL** (`src/app/lib/auth/dal.ts`): extend `getCurrentUser()`'s returned object with `avatar: user.avatar` (additive; the underlying row already has it). This feeds both the app bar and the profile page without extra queries.

7. **UserAvatar component** (`src/app/components/user-avatar.tsx`, new): server-safe MUI `Avatar`.
   - Props: `userId`, `displayName`, `avatar?: string | null`, `size` (default 40).
   - If `avatar` present → `<Avatar src={avatar} alt={displayName} />`.
   - Else → initials (first letter of up to 2 words, uppercased) on a deterministic background color derived from a simple hash of `userId` over a fixed palette.

8. **Profile page** (`src/app/(app)/profile/page.tsx`, new, server component):
   - `getCurrentUser()`; render `<Typography variant="h1">Edit profile<span className="text-brand">.</span></Typography>` inside `<main className="app-content">` (match dashboard heading style) and the client form below.

9. **Profile form** (`src/app/(app)/profile/profile-form.tsx`, new, client component):
   - `useActionState(updateProfileAction, undefined)`; `displayName` MUI TextField with initial value and error/helper text from state.
   - Avatar preview via `UserAvatar` (size ~120); hidden file input (`accept="image/*"`) triggered by a "Change photo" label Button.
   - On file select: read via `FileReader`, draw center-cropped 256×256 to a canvas, `toDataURL("image/jpeg", 0.8)`, store in **controlled React state**; render `<input type="hidden" name="avatar" value={avatarState}>` so the resized data URL submits. (Avoid the previous DOM `querySelector` hack.)
   - Show `state.errors.avatar` / `state.errors.displayName` inline; submit button disabled while pending.

10. **App bar wiring**:
    - `src/app/(app)/layout.tsx` (server): `const user = await getCurrentUser()` and pass `{ userId, displayName, avatar }` to `MMAppBar`.
    - `src/app/appbar/appbar.tsx`: accept and forward those props to `ProfileMenu`.
    - `src/app/appbar/profile-menu.tsx`: replace `<PersonOutlined />` with `<UserAvatar ... size={32} />`; add an "Edit profile" `next/link` to `/profile` (with an icon, matching menu item styling) above the existing Sign out form; keep `aria-label="Profile"` and menu a11y attributes.

## Validation

- `npm run lint`, `npm run typecheck`, `npm test`.
- Unit tests (colocated, vitest):
  - `src/app/components/user-avatar.test.tsx`: initials fallback text, deterministic color for a given userId, `src` used when avatar present.
  - Optional: `updateProfile` round-trip in a users test if a users test file pattern exists; otherwise cover via action-level manual check.
- E2E (`e2e/profile.journey.spec.ts`, new, using `src/test/fixtures.ts`): log in → profile menu shows initials → open menu → "Edit profile" → change display name → save → redirected to dashboard, menu shows new initials. Avatar upload via `setInputFiles` with a small fixture image is a stretch goal; if canvas/FileReader is flaky in Playwright, verify manually and note it.
- Manual check: upload a large photo, confirm it is resized and stored; confirm old avatar replaced.

## Risks / notes

- Data URLs bloat `users` rows and every `getCurrentUser` read; the 200KB char cap and 256×256 JPEG keep this bounded (~30KB typical).
- `revalidatePath("/dashboard")` matters because the app bar is rendered from the `(app)` layout.
- Do not commit without explicit approval.
