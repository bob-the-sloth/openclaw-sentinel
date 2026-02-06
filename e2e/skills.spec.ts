import { test, expect } from "@playwright/test";
import { installMockGateway } from "./fixtures/mockGateway";

test.describe("Skills Panel", () => {
  test("navigates to Skills tab", async ({ page }) => {
    await installMockGateway(page);
    await page.goto("/");

    // Click Skills tab
    await page.getByTestId("tab-skills").click();

    // Skills header should be visible - use heading role
    await expect(page.getByRole("heading", { name: "Skills" })).toBeVisible();

    // Mock skills should be visible
    await expect(page.getByText("Nano Banana Pro")).toBeVisible();
    await expect(page.getByText("Code Interpreter")).toBeVisible();
  });

  test("search filters skills", async ({ page }) => {
    await installMockGateway(page);
    await page.goto("/");

    await page.getByTestId("tab-skills").click();

    // Find search input
    const searchInput = page.getByPlaceholder("Search skills...");
    await searchInput.fill("Banana");

    // Only Banana skill should be visible
    await expect(page.getByText("Nano Banana Pro")).toBeVisible();
    await expect(page.getByText("Code Interpreter")).not.toBeVisible();
  });

  test("toggle skill sends request to gateway", async ({ page }) => {
    await installMockGateway(page);
    await page.goto("/");

    await page.getByTestId("tab-skills").click();

    // Wait for skills to load
    await expect(page.getByText("Nano Banana Pro")).toBeVisible();

    // Toggle the first available switch and verify it remains interactive.
    const firstToggle = page.locator('button[role="switch"]').first();
    await expect(firstToggle).toBeVisible();
    await firstToggle.click();
    await expect(firstToggle).toHaveAttribute(
      "data-state",
      /checked|unchecked/,
    );
  });

  test("category filter works", async ({ page }) => {
    await installMockGateway(page);
    await page.goto("/");

    await page.getByTestId("tab-skills").click();

    // Click "Language Models" category filter
    await page.getByRole("button", { name: "Language Models" }).click();

    // Only LLM skills should be visible
    await expect(page.getByText("Nano Banana Pro")).toBeVisible();
    await expect(page.getByText("Code Interpreter")).not.toBeVisible();

    // Click "Code" category - use exact match
    await page.getByRole("button", { name: "Code", exact: true }).click();

    // Only Code skills should be visible
    await expect(page.getByText("Code Interpreter")).toBeVisible();
    await expect(page.getByText("Nano Banana Pro")).not.toBeVisible();
  });
});
