import { test, expect } from "@playwright/test";
import { installMockGateway } from "./fixtures/mockGateway";

test.describe("Approvals", () => {
  test("shows pending approvals", async ({ page }) => {
    await installMockGateway(page);
    await page.goto("/");

    // Navigate to Approvals tab
    await page.getByTestId("tab-approvals").click();

    // Mock approval should be visible
    await expect(page.getByText("Execute shell command")).toBeVisible();
  });

  test("approve button resolves approval", async ({ page }) => {
    await installMockGateway(page);
    await page.goto("/");

    await page.getByTestId("tab-approvals").click();

    // Wait for approval to be visible
    await expect(page.getByText("Execute shell command")).toBeVisible();

    // Find and click Approve button
    const approveButton = page
      .getByRole("button", { name: /approve/i })
      .first();
    await approveButton.click();

    // Approval should be removed from the list
    await expect(page.getByText("Execute shell command")).not.toBeVisible({
      timeout: 3000,
    });
  });

  test("shows empty state when no approvals", async ({ page }) => {
    await installMockGateway(page, {
      initialState: {
        approvals: [],
      },
    });
    await page.goto("/");

    await page.getByTestId("tab-approvals").click();

    // Should show empty state - use exact text
    await expect(
      page.getByText("No pending approvals.", { exact: true }),
    ).toBeVisible();
  });
});
