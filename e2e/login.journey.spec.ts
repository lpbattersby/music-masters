import { expect, test, createTestUsers, testUser } from "@/test/fixtures";
import { loginAs, expectNoA11yViolations } from "@/test/e2e-helpers";

test.describe("login journey", () => {
  test("a visitor can login and land on the dashboard", async ({ page }) => {
    const [user] = await createTestUsers(1);
    await page.goto("/");
    await page.getByRole("link", { name: "Login" }).click();
    await expect(page).toHaveURL("/login");

    await expectNoA11yViolations(page);

    await page.getByLabel("Username").fill("wrongusername");
    await page.getByLabel("Password").fill(testUser.password);
    await page.getByRole("button", { name: "Confirm" }).click();
    await expect(page.getByText("Invalid username or password.")).toBeVisible();

    await page.getByLabel("Username").fill(user.username);
    await page.getByLabel("Password").fill("incorrectpassword123!");
    await page.getByRole("button", { name: "Confirm" }).click();

    await expect(page.getByText("Invalid username or password.")).toBeVisible();

    await loginAs(page, user.username);
    await expect(
      page.getByRole("heading", { name: "Your groups." }),
    ).toBeVisible();
  });
});
