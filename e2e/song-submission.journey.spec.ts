import { createMembership } from "@/app/lib/memberships";
import {
  expect,
  test,
  createTestUsers,
  createTestGroups,
  createTestRounds,
} from "@/test/fixtures";
import { loginAs } from "./helpers";

test.describe("song submission journey", () => {
  test("a user can submit a song and see it reflected", async ({ page }) => {
    const [user] = await createTestUsers(1);
    const [group] = await createTestGroups(1, user.userId);
    await createMembership({ userId: user.userId, groupId: group.groupId });
    await createTestRounds(1, group.groupId);
    await loginAs(page, user.username);
    await page.goto(`/groups/${group.groupId}`);
    await expect(
      page.getByRole("heading", { name: group.name, exact: true }),
    ).toBeVisible();
    await expect(
      page
        .getByRole("group", { name: "Yet to submit" })
        .getByTitle("Test User"),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Submit Song/ }),
    ).toBeVisible();
    await page.getByRole("button", { name: /Submit Song/ }).click();
    await expect(
      page.getByRole("dialog", { name: "Submit Song" }),
    ).toBeVisible();
    await page
      .getByLabel("SoundCloud URL")
      .fill("https://soundcloud.com/example");
    await page.getByRole("button", { name: "Confirm" }).click();
    await expect(
      page.getByRole("group", { name: "Submitted" }).getByTitle("Test User"),
    ).toBeVisible();
    // After a successful submission the round is still in the submitting
    // window, so the submit button remains available for replacing the song.
    await expect(
      page.getByRole("button", { name: /Submit Song/ }),
    ).toBeVisible();
  });
});
