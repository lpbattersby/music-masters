import { createMembership } from "@/app/lib/memberships";
import { createRound } from "@/app/lib/rounds";
import { upsertSongSubmission } from "@/app/lib/submissions";
import {
  expect,
  test,
  createTestUsers,
  createTestGroups,
  dateOffset,
} from "@/test/fixtures";
import { loginAs } from "@/test/e2e-helpers";

declare global {
  interface Window {
    __scEmit?: (event: string, ...args: unknown[]) => void;
  }
}

test.describe("song playlist", () => {
  test("hides names during voting", async ({ page }) => {
    const [user] = await createTestUsers(1);
    const [group] = await createTestGroups(1, user.userId);
    await createMembership({ userId: user.userId, groupId: group.groupId });

    const round = await createRound({
      name: "Voting round",
      groupId: group.groupId,
      description: "Test",
      submissionDeadline: dateOffset(-1),
      votingDeadline: dateOffset(3),
    });

    await upsertSongSubmission({
      roundId: round.roundId,
      userId: user.userId,
      songUrl: "https://soundcloud.com/artist/song",
    });

    await loginAs(page, user.username);
    await page.goto(`/groups/${group.groupId}`);

    const songsList = page
      .getByRole("heading", { name: "Songs" })
      .locator("xpath=following-sibling::ul");
    await expect(songsList).toBeVisible();
    await expect(
      songsList.getByText(user.displayName, { exact: true }),
    ).not.toBeVisible();
  });

  test("reveals names when round is finished", async ({ page }) => {
    const [user] = await createTestUsers(1);
    const [group] = await createTestGroups(1, user.userId);
    await createMembership({ userId: user.userId, groupId: group.groupId });

    const round = await createRound({
      name: "Finished round",
      groupId: group.groupId,
      description: "Test",
      submissionDeadline: dateOffset(-3),
      votingDeadline: dateOffset(-1),
    });

    await upsertSongSubmission({
      roundId: round.roundId,
      userId: user.userId,
      songUrl: "https://soundcloud.com/artist/song",
    });

    await loginAs(page, user.username);
    await page.goto(`/groups/${group.groupId}`);

    const songsList = page
      .getByRole("heading", { name: "Songs" })
      .locator("xpath=following-sibling::ul");
    await expect(songsList).toBeVisible();
    await expect(
      songsList.getByText(user.displayName, { exact: true }),
    ).toBeVisible();
  });

  test("seek bar reflects playProgress position and duration", async ({
    page,
  }) => {
    // Stub the SoundCloud Widget API before the page loads so that
    // loadWidgetApi() resolves synchronously without a network request.
    // The stub registers every widget instance in a global array and
    // exposes an emit helper so the test can drive widget events.
    await page.addInitScript(() => {
      const instances: {
        emit(event: string, ...args: unknown[]): void;
      }[] = [];
      window.SC = {
        Widget: () => {
          const handlers: Record<string, ((...args: unknown[]) => void)[]> = {};
          const widget = {
            bind: (event: string, cb: (...args: unknown[]) => void) => {
              (handlers[event] ??= []).push(cb);
              return widget;
            },
            unbind: (event: string, cb: (...args: unknown[]) => void) => {
              handlers[event] = (handlers[event] ?? []).filter((h) => h !== cb);
              return widget;
            },
            load: (_url: string, options?: { callback?: () => void }) => {
              options?.callback?.();
              return widget;
            },
            play: () => widget,
            pause: () => widget,
            toggle: () => widget,
            next: () => widget,
            prev: () => widget,
            skip: () => widget,
            seekTo: () => widget,
            setVolume: () => widget,
            getPosition: (callback: (position: number) => void) => {
              callback(0);
              return widget;
            },
            getDuration: (callback: (duration: number) => void) => {
              callback(180_000);
              return widget;
            },
            isPaused: () => widget,
          };
          instances.push({
            emit: (event: string, ...args: unknown[]) =>
              handlers[event]?.forEach((h) => h(...args)),
          });
          return widget;
        },
      };
      window.__scEmit = (event: string, ...args: unknown[]) => {
        instances.forEach((w) => w.emit(event, ...args));
      };
    });

    const [user] = await createTestUsers(1);
    const [group] = await createTestGroups(1, user.userId);
    await createMembership({ userId: user.userId, groupId: group.groupId });

    const round = await createRound({
      name: "Seek round",
      groupId: group.groupId,
      description: "Test",
      submissionDeadline: dateOffset(-1),
      votingDeadline: dateOffset(3),
    });

    await upsertSongSubmission({
      roundId: round.roundId,
      userId: user.userId,
      songUrl: "https://soundcloud.com/artist/song",
    });

    await loginAs(page, user.username);
    await page.goto(`/groups/${group.groupId}`);

    const songsList = page
      .getByRole("heading", { name: "Songs" })
      .locator("xpath=following-sibling::ul");
    await expect(songsList).toBeVisible();

    const slider = page.getByRole("slider");
    await expect(slider).toBeVisible();

    // Start playback on the first track so loadedUrlRef is set, then drive the
    // widget's playProgress event — the same channel the component uses to
    // fill the seek bar.
    await page
      .getByRole("button", { name: `Play https://soundcloud.com/artist/song` })
      .click();

    await page.evaluate(() => {
      window.__scEmit?.("playProgress", { currentPosition: 30_000 });
    });

    // The slider should reflect position=30000ms, max=180000ms.
    await expect(slider).toHaveAttribute("aria-valuenow", "30000");
    await expect(slider).toHaveAttribute("aria-valuemax", "180000");
  });
});
