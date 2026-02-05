import { test, expect } from "@playwright/test";
import { installMockGateway } from "./fixtures/mockGateway";

test.describe("Mission Queue", () => {
  test("quick-add creates task when connected", async ({ page }) => {
    await installMockGateway(page);
    await page.goto("/");

    // Wait for connection
    await expect(page.getByTestId("connection-status")).toContainText("Online");

    // Click "Add task" button in INBOX column
    const addButton = page.getByTestId("quick-add-button-INBOX");
    await addButton.click();

    // Input should be visible
    const input = page.getByTestId("quick-add-input-INBOX");
    await expect(input).toBeVisible();

    // Type task title and press Enter
    await input.fill("Test new mission from E2E");
    await input.press("Enter");

    // Task should appear (eventually, after gateway responds)
    // Note: The mock gateway creates an optimistic mission
    await expect(page.getByText("Test new mission from E2E")).toBeVisible({
      timeout: 3000,
    });
  });

  test("delete task shows undo toast", async ({ page }) => {
    // Start with a task in the state
    await installMockGateway(page, {
      initialState: {
        missions: [
          {
            id: "task-delete-test",
            title: "Task to delete",
            status: "queued",
            priority: "medium",
            tags: [],
            order: 0,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        ],
      },
    });
    await page.goto("/");

    // Wait for task to be visible first
    const taskCard = page.getByTestId("task-card-task-delete-test");
    await expect(taskCard).toBeVisible({ timeout: 10000 });

    // Hover the task card to reveal delete button
    await taskCard.hover();

    // Click delete
    const deleteButton = page.getByTestId("task-delete-task-delete-test");
    await deleteButton.click();

    // Toast with "Undo" should appear - use exact to avoid strict mode
    await expect(page.getByText("Task deleted", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Undo" })).toBeVisible();

    // Task should be removed from view
    await expect(taskCard).not.toBeVisible();
  });

  test("undo restores deleted task", async ({ page }) => {
    await installMockGateway(page, {
      initialState: {
        missions: [
          {
            id: "task-undo-test",
            title: "Task for undo test",
            status: "queued",
            priority: "high",
            tags: [],
            order: 0,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          },
        ],
      },
    });
    await page.goto("/");

    const taskCard = page.getByTestId("task-card-task-undo-test");
    await expect(taskCard).toBeVisible({ timeout: 10000 });
    await taskCard.hover();
    await page.getByTestId("task-delete-task-undo-test").click();

    // Click Undo button in toast
    await page.getByRole("button", { name: "Undo" }).click();

    // Task should reappear
    await expect(taskCard).toBeVisible();
  });

  test("columns show task count badges", async ({ page }) => {
    await installMockGateway(page);
    await page.goto("/");

    // Wait for connection
    await expect(page.getByTestId("connection-status")).toContainText("Online");

    // All column count badges should be visible
    await expect(page.getByTestId("kanban-count-INBOX")).toBeVisible();
    await expect(page.getByTestId("kanban-count-ASSIGNED")).toBeVisible();
    await expect(page.getByTestId("kanban-count-IN_PROGRESS")).toBeVisible();
    await expect(page.getByTestId("kanban-count-REVIEW")).toBeVisible();
    await expect(page.getByTestId("kanban-count-DONE")).toBeVisible();

    // Verify they show numeric counts (using default mock data)
    await expect(page.getByTestId("kanban-count-INBOX")).toContainText(/\d+/);
    await expect(page.getByTestId("kanban-count-IN_PROGRESS")).toContainText(
      /\d+/,
    );
  });
});
