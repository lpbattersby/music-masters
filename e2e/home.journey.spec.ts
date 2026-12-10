import { expect, test } from "@/test/fixtures";
import { expectNoA11yViolations } from "@/test/e2e-helpers";

test.describe("landing page", () => {
  test("shows the login and sign up calls to action", async ({ page }) => {
    await page.goto("/");

    await expectNoA11yViolations(page);

    await expect(page.getByRole("link", { name: "Login" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Sign Up" })).toBeVisible();
  });
});
