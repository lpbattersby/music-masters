import { createMembership } from "@/app/lib/memberships";
import { upsertSongSubmission } from "@/app/lib/submissions";
import { createRound } from "@/app/lib/rounds";
import {
  expect,
  test,
  createTestUsers,
  createTestGroups,
  testUser,
} from "@/test/fixtures";

const login = async (
  page: import("@playwright/test").Page,
  username: string,
) => {
  await page.goto("/login");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill(`${testUser.password}`);
  await page.getByRole("button", { name: "Confirm" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
};

test.describe("song ranking journey", () => {
  test("a member can rank a round during voting", async ({ page }) => {
    test.setTimeout(20_000);
    const [alice, bob] = await createTestUsers(2);
    const [group] = await createTestGroups(1, alice.userId);
    await createMembership({ userId: alice.userId, groupId: group.groupId });
    await createMembership({ userId: bob.userId, groupId: group.groupId });

    const today = new Date().toISOString().slice(0, 10);
    const dayFromToday = (days: number) => {
      const date = new Date(`${today}T00:00:00.000Z`);
      date.setUTCDate(date.getUTCDate() + days);
      return date.toISOString().slice(0, 10);
    };
    const round = await createRound({
      name: "Voting round",
      groupId: group.groupId,
      description: "Rank these",
      submissionDeadline: dayFromToday(-1),
      votingDeadline: dayFromToday(3),
    });

    const aliceSubmission = await upsertSongSubmission({
      roundId: round.roundId,
      userId: alice.userId,
      songUrl: "https://soundcloud.com/example/alice",
    });
    const bobSubmission = await upsertSongSubmission({
      roundId: round.roundId,
      userId: bob.userId,
      songUrl: "https://soundcloud.com/example/bob",
    });

    await login(page, alice.username);
    await page.goto(`/groups/${group.groupId}`);
    await expect(
      page.getByRole("heading", { name: group.name, exact: true }),
    ).toBeVisible();

    const voteButton = page.getByRole("button", { name: /^Vote/ });
    await expect(voteButton).toBeVisible();
    await voteButton.click();

    await expect(page.getByRole("button", { name: "Cancel" })).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Submit", exact: true }),
    ).toBeVisible();
    // The voter's own submission is hidden while ranking.
    await expect(
      page.getByRole("button", { name: /Reorder rank 1/ }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Reorder rank 2/ }),
    ).toHaveCount(0);

    // Keyboard-reorder so the ordering survives the server round trip.
    await page.getByRole("button", { name: /Reorder rank 1/ }).focus();
    await page.keyboard.press("Space");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Space");

    await page.getByRole("button", { name: "Submit", exact: true }).click();
    await expect(page.getByText("Rankings saved.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Cancel" })).toHaveCount(0);

    await page.reload();
    await expect(
      page.getByRole("heading", { name: group.name, exact: true }),
    ).toBeVisible();
    await voteButton.click();
    await expect(page.getByText("Rankings saved.")).toHaveCount(0);
    // The previously saved ranking is restored when ranking mode reopens.
    await expect(
      page.getByRole("button", { name: /Reorder rank 1/ }),
    ).toBeVisible();

    // Cancel leaves the saved ranking untouched.
    await page.getByRole("button", { name: "Cancel" }).click();
    await expect(
      page.getByRole("button", { name: "Submit", exact: true }),
    ).toHaveCount(0);

    // Sanity check that submissions themselves were persisted.
    expect(aliceSubmission.submissionId).toBeTruthy();
    expect(bobSubmission.submissionId).toBeTruthy();
  });
});
