import { test, expect } from "@playwright/test";
import { installMockGateway } from "./fixtures/mockGateway";

test.describe("Parity shell shortcuts", () => {
  test("opens command palette with Ctrl/Cmd+K and can navigate tabs", async ({
    page,
    browserName,
  }) => {
    await installMockGateway(page);
    await page.goto("/");

    await page.keyboard.press(browserName === "webkit" ? "Meta+K" : "Control+K");
    await expect(page.getByPlaceholder("Type a command...")).toBeVisible();

    await page.getByPlaceholder("Type a command...").fill("Go to Approvals");
    await page.keyboard.press("Enter");

    await expect(page.getByTestId("tab-approvals")).toHaveAttribute(
      "data-state",
      "active",
    );
  });

  test("slash focuses chat input when chat tab is active", async ({ page }) => {
    await installMockGateway(page);
    await page.goto("/");
    await page.getByTestId("tab-chat").click();

    await page.keyboard.press("/");
    await expect(page.locator("[data-chat-input]")).toBeFocused();
  });
});
