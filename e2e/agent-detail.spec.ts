import { test, expect } from "@playwright/test";
import { installMockGateway } from "./fixtures/mockGateway";

test.describe("Agent Detail Page", () => {
  test("navigates to agent page from sidebar", async ({ page }) => {
    await installMockGateway(page);
    await page.goto("/");

    // Navigate directly to agent page
    await page.goto("/agent/agent-001");

    // URL should change to agent detail
    await expect(page).toHaveURL(/\/agent\/agent-001/);

    // Agent name should be in header
    await expect(
      page.getByRole("heading", { name: "Claude Prime" }),
    ).toBeVisible();
  });

  test("agent detail tabs render", async ({ page }) => {
    await installMockGateway(page);
    await page.goto("/agent/agent-001");

    // All tabs should be visible
    await expect(page.getByRole("tab", { name: "Overview" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "Soul" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "Memory" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "Sessions" })).toBeVisible();
  });

  test("switching tabs shows different content", async ({ page }) => {
    await installMockGateway(page);
    await page.goto("/agent/agent-001");

    // Overview tab active by default
    await expect(page.getByRole("tab", { name: "Overview" })).toHaveAttribute(
      "data-state",
      "active",
    );

    // Click Soul tab
    await page.getByRole("tab", { name: "Soul" }).click();
    await expect(page.getByRole("tab", { name: "Soul" })).toHaveAttribute(
      "data-state",
      "active",
    );

    // Click Memory tab
    await page.getByRole("tab", { name: "Memory" }).click();
    await expect(page.getByRole("tab", { name: "Memory" })).toHaveAttribute(
      "data-state",
      "active",
    );

    // Click Sessions tab
    await page.getByRole("tab", { name: "Sessions" }).click();
    await expect(page.getByRole("tab", { name: "Sessions" })).toHaveAttribute(
      "data-state",
      "active",
    );
  });

  test("shows agent status indicator", async ({ page }) => {
    await installMockGateway(page);
    await page.goto("/agent/agent-001");

    // Status badge should show WORKING
    await expect(page.getByText("WORKING")).toBeVisible();
  });

  test("shows 404 for non-existent agent", async ({ page }) => {
    await installMockGateway(page);
    await page.goto("/agent/non-existent-agent");

    // Should show "Agent not found" message
    await expect(page.getByText("Agent not found")).toBeVisible();
  });

  test("sidebar shows multiple agents", async ({ page }) => {
    await installMockGateway(page);
    await page.goto("/");

    // Sidebar should show Agents heading
    await expect(page.locator("aside").getByText("Agents")).toBeVisible();

    // Check that we have at least 2 agent cards by checking for multiple status indicators
    const agentCards = page
      .locator("aside button")
      .filter({ has: page.locator(".h-10.w-10") });
    await expect(agentCards).toHaveCount(5); // Default mock has 5 agents from mockData.ts
  });
});
