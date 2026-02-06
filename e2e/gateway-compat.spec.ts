import { test, expect } from "@playwright/test";
import { installMockGateway } from "./fixtures/mockGateway";

const CURRENT_ONLY_METHODS = [
  "connect",
  "health",
  "system-presence",
  "agents.list",
  "sessions.list",
  "skills.status",
  "skills.update",
  "node.list",
  "exec.approvals.get",
  "exec.approval.resolve",
  "chat.history",
  "chat.send",
  "agent",
];

const LEGACY_ONLY_METHODS = [
  "connect",
  "health",
  "system-presence",
  "agents.list",
  "sessions.list",
  "skills.list",
  "skills.toggle",
  "node.list",
  "exec.approvals.list",
  "exec.approval.resolve",
  "chat.history",
  "chat.send",
  "agent",
];

test.describe("Gateway compatibility", () => {
  test("hydrates from current-only gateway methods", async ({ page }) => {
    await installMockGateway(page, { supportedMethods: CURRENT_ONLY_METHODS });
    await page.goto("/");

    const connectionStatus = page.getByTestId("connection-status");
    await expect(connectionStatus).toContainText("Online");

    await page.getByTestId("tab-skills").click();
    await expect(page.getByText("Nano Banana Pro")).toBeVisible();

    const firstToggle = page.locator('button[role="switch"]').first();
    await expect(firstToggle).toHaveAttribute("data-state", "checked");
    await firstToggle.click();
    await expect(firstToggle).toHaveAttribute("data-state", "unchecked");
  });

  test("hydrates from legacy-only gateway methods", async ({ page }) => {
    await installMockGateway(page, { supportedMethods: LEGACY_ONLY_METHODS });
    await page.goto("/");

    const connectionStatus = page.getByTestId("connection-status");
    await expect(connectionStatus).toContainText("Online");

    await page.getByTestId("tab-skills").click();
    await expect(page.getByText("Code Interpreter")).toBeVisible();

    const firstToggle = page.locator('button[role="switch"]').first();
    await firstToggle.click();
    await expect(firstToggle).toHaveAttribute("data-state", "unchecked");
  });

  test("shows graceful approvals fallback when list methods are unavailable", async ({
    page,
  }) => {
    await installMockGateway(page, {
      supportedMethods: CURRENT_ONLY_METHODS.filter(
        (method) => method !== "exec.approvals.get",
      ),
    });
    await page.goto("/");

    await page.getByTestId("tab-approvals").click();
    await expect(
      page.getByText(
        "Pending approvals list unsupported by this gateway version; showing event-driven approvals only.",
      ),
    ).toBeVisible();
  });
});
