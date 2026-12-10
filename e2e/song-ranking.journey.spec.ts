import { createMembership } from "@/app/lib/memberships";
import { upsertSongSubmission } from "@/app/lib/submissions";
import { createRound } from "@/app/lib/rounds";
import {
  expect,
  test,
  createTestUsers,
  createTestGroups,
  dateOffset,
} from "@/test/fixtures";
import { loginAs } from "./helpers";

test.describe("song ranking journey", () => {
  test("a member can rank a round during voting", async ({ page }) => {
    test.setTimeout(20_000);
    const [alice, bob] = await createTestUsers(2);
    const [group] = await createTestGroups(1, alice.userId);
    await createMembership({ userId: alice.userId, groupId: group.groupId });
    await createMembership({ userId: bob.userId, groupId: group.groupId });

    const round = await createRound({
      name: "Voting round",
      groupId: group.groupId,
      description: "Rank these",
      submissionDeadline: dateOffset(-1),
      votingDeadline: dateOffset(3),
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

    await loginAs(page, alice.username);
    await page.goto(`/groups/${group.groupId}`);
    await expect(
      page.getByRole("heading", { name: group.name, exact: true }),
    ).toBeVisible();
    // No voted indicators before anyone has ranked.
    await expect(
      page.getByRole("group", { name: "Voted" }).getByTitle("Test User"),
    ).toHaveCount(0);
    await expect(
      page.getByRole("group", { name: "Yet to vote" }).getByTitle("Test User"),
    ).toHaveCount(2);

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
    // The voting status shows alice as having voted; bob has not.
    await expect(
      page.getByRole("group", { name: "Voted" }).getByTitle("Test User"),
    ).toHaveCount(1);
    await expect(
      page.getByRole("group", { name: "Yet to vote" }).getByTitle("Test User"),
    ).toHaveCount(1);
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
