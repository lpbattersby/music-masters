import { createMembership } from "@/app/lib/memberships";
import {
  expect,
  test,
  createTestUsers,
  createTestGroups,
  dateOffset,
} from "@/test/fixtures";
import { loginAs, logout, expectNoA11yViolations } from "@/test/e2e-helpers";

test.describe("create group journey", () => {
  test("a visitor can create a group and get redirected to the group page", async ({
    page,
  }) => {
    test.setTimeout(10_000);

    const [user] = await createTestUsers(1);
    await loginAs(page, user.username);
    await expect(
      page.getByRole("navigation", { name: "Main navigation" }),
    ).toBeVisible();
    await expect(
      page.getByRole("banner").getByRole("button", { name: "Profile" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Activity", exact: true }),
    ).toBeDisabled();

    await expectNoA11yViolations(page);

    await page.getByRole("button", { name: "Create Group" }).click();

    const dialog = page.getByRole("dialog", { name: "Create Group" });

    await expect(dialog).toBeVisible();
    const container = page.locator(".MuiDialog-container").filter({
      has: dialog,
    });
    await expect(container).toHaveCSS("opacity", "1");

    await expectNoA11yViolations(page);

    await page.getByLabel("Description").fill("To");
    await page.getByRole("button", { name: "Confirm" }).click();
    await expect(
      page.getByText("Description must be at least 3 characters long"),
    ).toBeVisible();

    await page.getByLabel("Name", { exact: true }).fill("a");
    await page.getByRole("button", { name: "Confirm" }).click();
    await expect(
      page.getByText("Name must be at least 2 characters long."),
    ).toBeVisible();

    await page.getByLabel("Submission window").fill("0");
    await page.getByRole("button", { name: "Confirm" }).click();
    await expect(
      page.getByText("Submission window must be at least 1 day."),
    ).toBeVisible();

    await page.getByLabel("Voting window").fill("0");
    await page.getByRole("button", { name: "Confirm" }).click();
    await expect(
      page.getByText("Voting window must be at least 1 day."),
    ).toBeVisible();

    await page.getByLabel("Description").fill("Valid description");
    await page.getByLabel("Name", { exact: true }).fill("Valid Group Name");
    await page.getByLabel("Submission window").fill("1");
    await page.getByLabel("Voting window").fill("1");
    await page.getByRole("button", { name: "Confirm" }).click();

    await expect(page).toHaveURL(
      /\/groups\/[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i,
    );
    await expect(
      page.getByRole("navigation", { name: "Main navigation" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("heading", { name: "Current round" }),
    ).toBeVisible();
    await expect(
      page.getByText("No round yet.", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Create round", exact: true }),
    ).toBeEnabled();

    await expectNoA11yViolations(page);

    await page.goto("/dashboard");
    await expect(
      page.getByRole("link", {
        name: "Valid Group Name",
        exact: true,
      }),
    ).toBeVisible();
    await expect(
      page.getByText("No round yet.", { exact: true }),
    ).toBeVisible();
  });
});

test.describe("view group journey", () => {
  test("a visitor can view group details on the group page", async ({
    page,
  }) => {
    const [user] = await createTestUsers(1);
    const [group] = await createTestGroups(1, user.userId);
    await createMembership({
      userId: user.userId,
      groupId: group.groupId,
    });

    await loginAs(page, user.username);

    await page.getByRole("link", { name: group.name }).click();
    await expect(page).toHaveURL(`/groups/${group.groupId}`);
    await expect(page.getByRole("main")).toContainText(`${group.name}`);
    await expect(page.getByRole("main")).toContainText(`${group.description}`);
  });
});

test.describe("join group journey", () => {
  test("a user can join a group using the invite link", async ({ page }) => {
    const [user1, user2] = await createTestUsers(2);
    const [group] = await createTestGroups(1, user1.userId);
    await createMembership({
      userId: user1.userId,
      groupId: group.groupId,
    });

    await loginAs(page, user1.username);

    await page.goto(`/groups/${group.groupId}`);
    await page
      .getByRole("button", {
        name: "Copy invite link",
        exact: true,
      })
      .click();

    await logout(page);

    await loginAs(page, user2.username);

    await page.goto(`/groups/${group.groupId}`);
    await expect(
      page.getByRole("heading", { name: group.name, exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Join", exact: true }),
    ).toBeVisible();
    // Non-owners do not get a "Create round" button.
    await expect(
      page.getByRole("button", { name: "Create round", exact: true }),
    ).toHaveCount(0);

    await expectNoA11yViolations(page);

    await page.getByRole("button", { name: "Join" }).click();
    await expect(
      page.getByRole("button", {
        name: "Copy invite link",
        exact: true,
      }),
    ).toBeVisible();
    // Non-owners still do not get a "Create round" button after joining.
    await expect(
      page.getByRole("button", { name: "Create round", exact: true }),
    ).toHaveCount(0);

    await page.goto("/dashboard");
    await expect(
      page.getByRole("link", {
        name: group.name,
        exact: true,
      }),
    ).toBeVisible();
  });
});

test.describe("create round journey", () => {
  test("a user can create a round in a group", async ({ page }) => {
    const [user] = await createTestUsers(1);
    const [group] = await createTestGroups(1, user.userId);

    await createMembership({
      userId: user.userId,
      groupId: group.groupId,
    });

    await loginAs(page, user.username);

    await page.goto(`/groups/${group.groupId}`);
    await expect(
      page.getByRole("heading", { name: group.name, exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Create round", exact: true }),
    ).toBeVisible();

    await expect(
      page.getByRole("heading", { name: "Current round" }),
    ).toBeVisible();
    await expect(
      page.getByText("No round yet.", { exact: true }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Create round" }).click();

    const roundDialog = page.getByRole("dialog", { name: "Create Round" });
    await expect(roundDialog).toBeVisible();
    const roundDialogContainer = page.locator(".MuiDialog-container").filter({
      has: roundDialog,
    });
    await expect(roundDialogContainer).toHaveCSS("opacity", "1");

    await expectNoA11yViolations(page);

    await page.getByLabel("Name").fill("P");
    await page.getByLabel("Description").fill("t");
    await page.getByLabel("Submission Deadline").fill(dateOffset(0));
    await page.getByLabel("Voting Deadline").fill(dateOffset(0));
    await page.getByRole("button", { name: "Confirm" }).click();

    await expect(
      page.getByText("Name must be at least 2 characters long."),
    ).toBeVisible();
    await expect(
      page.getByText("Description must be at least 3 characters long."),
    ).toBeVisible();
    await expect(
      page.getByText("Submission deadline must be after today (UTC)."),
    ).toBeVisible();
    await expect(
      page.getByText("Voting deadline must be after today (UTC)."),
    ).toBeVisible();

    await page.getByLabel("Name").fill("Round one");
    await page.getByLabel("Description").fill("Favourite tracks");
    await page.getByLabel("Submission Deadline").fill(dateOffset(1));
    await page.getByLabel("Voting Deadline").fill(dateOffset(1));
    await page.getByRole("button", { name: "Confirm" }).click();

    await expect(
      page.getByText("Voting deadline must be after the submission deadline."),
    ).toBeVisible();

    await page.getByLabel("Voting Deadline").fill(dateOffset(2));
    await page.getByRole("button", { name: "Confirm" }).click();

    await expect(page).toHaveURL(`/groups/${group.groupId}`);
    await expect(page.getByText("Round one | Favourite tracks")).toBeVisible();

    await page.goto("/dashboard");
    await expect(
      page.getByRole("heading", { name: "Round one", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Favourite tracks", { exact: true }),
    ).toBeVisible();
  });
});
