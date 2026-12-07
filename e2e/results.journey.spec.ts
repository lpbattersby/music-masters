import type { Page } from "@playwright/test";
import { createMembership } from "@/app/lib/memberships";
import { upsertSongSubmission } from "@/app/lib/submissions";
import { createRound } from "@/app/lib/rounds";
import { saveRanking } from "@/app/lib/rankings";
import {
  expect,
  test,
  createTestUsers,
  createTestGroups,
  testUser,
} from "@/test/fixtures";

const login = async (page: Page, username: string) => {
  await page.goto("/login");
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password").fill(testUser.password);
  await page.getByRole("button", { name: "Confirm" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
};

const logout = async (page: Page) => {
  await page.getByRole("button", { name: "Profile" }).click();
  await page.getByRole("button", { name: "Logout" }).click();
  await expect(page).toHaveURL(/\/$/);
};

test.describe("round results journey", () => {
  test("members can view results and the eligible chooser can create the next round", async ({
    page,
  }) => {
    test.setTimeout(60_000);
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

    const roundOne = await createRound({
      name: "Round one",
      groupId: group.groupId,
      description: "First round",
      submissionDeadline: dayFromToday(-5),
      votingDeadline: dayFromToday(-3),
    });
    const roundTwo = await createRound({
      name: "Round two",
      groupId: group.groupId,
      description: "Second round",
      submissionDeadline: dayFromToday(-2),
      votingDeadline: dayFromToday(-1),
    });

    const aliceSubmission = await upsertSongSubmission({
      roundId: roundOne.roundId,
      userId: alice.userId,
      songUrl: "https://soundcloud.com/example/alice",
    });
    await upsertSongSubmission({
      roundId: roundOne.roundId,
      userId: bob.userId,
      songUrl: "https://soundcloud.com/example/bob",
    });
    await saveRanking({
      roundId: roundOne.roundId,
      userId: bob.userId,
      submissionIds: [aliceSubmission.submissionId],
    });

    await login(page, alice.username);

    await page.goto(`/groups/${group.groupId}`);
    await expect(
      page.getByRole("heading", { name: group.name, exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "See Results", exact: true }),
    ).toBeVisible();
    await page.getByRole("link", { name: "See Results", exact: true }).click();
    await expect(page).toHaveURL(
      `/groups/${group.groupId}/rounds/${roundTwo.roundId}`,
    );

    await expect(
      page.getByRole("heading", { name: "Round two", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("No submissions.", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("No rankings recorded.", { exact: true }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Create Next Round", exact: true }),
    ).toBeVisible();

    await logout(page);
    await login(page, bob.username);
    await page.goto(`/groups/${group.groupId}/rounds/${roundTwo.roundId}`);
    await expect(
      page.getByRole("heading", { name: "Round two", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Create Next Round", exact: true }),
    ).toHaveCount(0);

    await logout(page);
    await login(page, alice.username);
    await page.goto(`/groups/${group.groupId}/rounds/${roundTwo.roundId}`);
    await page
      .getByRole("button", { name: "Create Next Round", exact: true })
      .click();
    const dialog = page.getByRole("dialog", { name: "Create Next Round" });
    await expect(dialog).toBeVisible();

    await dialog.getByLabel("Name").fill("Round three");
    await dialog.getByLabel("Description").fill("Third round");
    await dialog.getByLabel("Submission Deadline").fill(dayFromToday(1));
    await dialog.getByLabel("Voting Deadline").fill(dayFromToday(2));
    await dialog.getByRole("button", { name: "Confirm" }).click();

    await expect(page).toHaveURL(`/groups/${group.groupId}`);
    await expect(page.getByText("Round three | Third round")).toBeVisible();

    const pastRounds = page.locator('[aria-labelledby="past-rounds-title"]');
    await expect(
      pastRounds.getByRole("link", { name: "Round two", exact: true }),
    ).toBeVisible();
    await expect(
      pastRounds.getByRole("link", { name: "Round one", exact: true }),
    ).toBeVisible();

    await pastRounds
      .getByRole("link", { name: "Round one", exact: true })
      .click();
    await expect(page).toHaveURL(
      `/groups/${group.groupId}/rounds/${roundOne.roundId}`,
    );
    await expect(
      page.getByRole("heading", { name: "Round one", exact: true }),
    ).toBeVisible();
    await expect(page.getByText(`Winner: ${alice.displayName}`)).toBeVisible();

    const resultsList = page.getByRole("list", { name: "Round results" });
    await expect(resultsList).toBeVisible();
    await expect(
      resultsList.getByRole("button", { name: /1\. .*example\/alice/ }),
    ).toBeVisible();
    await expect(
      resultsList.getByText("1 point", { exact: true }),
    ).toBeVisible();
    await expect(
      resultsList.getByText("1 vote", { exact: true }),
    ).toBeVisible();
    await expect(
      resultsList.getByRole("button", { name: /2\. .*example\/bob/ }),
    ).toBeVisible();
    await expect(
      resultsList.getByText("0 votes", { exact: true }),
    ).toBeVisible();

    await resultsList.getByRole("button", { name: /example\/alice/ }).click();
    await expect(
      resultsList.getByText(`${bob.displayName}: 1st`, { exact: true }),
    ).toBeVisible();

    await expect(
      page.getByRole("button", { name: "Create Next Round", exact: true }),
    ).toHaveCount(0);
  });
});
