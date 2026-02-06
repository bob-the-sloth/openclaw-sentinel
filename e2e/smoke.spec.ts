import { test, expect } from "@playwright/test";
import { installMockGateway } from "./fixtures/mockGateway";

test.describe("Smoke tests", () => {
  test("app loads and shows header", async ({ page }) => {
    await installMockGateway(page);
    await page.goto("/");

    // Header visible
    await expect(page.getByText("OpenClaw")).toBeVisible();
    await expect(page.getByText("Sentinel")).toBeVisible();
  });

  test("connection becomes Online with mocked gateway", async ({ page }) => {
    await installMockGateway(page);
    await page.goto("/");

    // Wait for connection status to update
    const connectionStatus = page.getByTestId("connection-status");
    await expect(connectionStatus).toBeVisible();

    // Should show Online (not Demo Mode) with mocked gateway
    await expect(connectionStatus).toContainText("Online");
  });

  test("all main tabs render", async ({ page }) => {
    await installMockGateway(page);
    await page.goto("/");

    // All tabs should be visible
    await expect(page.getByTestId("tab-missions")).toBeVisible();
    await expect(page.getByTestId("tab-skills")).toBeVisible();
    await expect(page.getByTestId("tab-chat")).toBeVisible();
    await expect(page.getByTestId("tab-sessions")).toBeVisible();
    await expect(page.getByTestId("tab-nodes")).toBeVisible();
    await expect(page.getByTestId("tab-approvals")).toBeVisible();
  });

  test("kanban columns render with correct labels", async ({ page }) => {
    await installMockGateway(page);
    await page.goto("/");

    // Open Missions tab
    await page.getByTestId("tab-missions").click();

    // Use heading role for column headers to avoid ambiguity
    await expect(page.getByRole("heading", { name: "Inbox" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Assigned" })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "In Progress" }),
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: "Review" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Done" })).toBeVisible();
  });
});
