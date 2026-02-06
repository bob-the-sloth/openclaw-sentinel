import { test, expect, Page } from "@playwright/test";
import { installMockGateway } from "./fixtures/mockGateway";

async function injectMission(
  page: Page,
  mission: { id: string; title: string; priority?: string },
) {
  await page.evaluate((m) => {
    const store = (
      window as Window & {
        __openclaw_store__?: {
          setState: (
            updater: (
              prev: { missions: Array<{ id: string; order: number }> },
            ) => {
              missions: Array<{
                id: string;
                title: string;
                description: string;
                status: "INBOX";
                priority: string;
                tags: string[];
                order: number;
                createdAt: Date;
                updatedAt: Date;
              }>;
            },
          ) => void;
        };
      }
    ).__openclaw_store__;
    if (store) {
      store.setState((prev) => ({
        missions: [
          ...prev.missions,
          {
            id: m.id,
            title: m.title,
            description: "",
            status: "INBOX",
            priority: m.priority ?? "medium",
            tags: [],
            order: prev.missions.length,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        ],
      }));
    }
  }, mission);
}

test.describe("Mission Queue", () => {
  test("quick-add creates task when connected", async ({ page }) => {
    await installMockGateway(page);
    await page.goto("/");
    await page.getByTestId("tab-missions").click();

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
    await installMockGateway(page);
    await page.goto("/");
    await page.getByTestId("tab-missions").click();

    // Wait for connection, then inject mission directly into store
    await expect(page.getByTestId("connection-status")).toContainText("Online");
    await injectMission(page, {
      id: "task-delete-test",
      title: "Task to delete",
    });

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
    await installMockGateway(page);
    await page.goto("/");
    await page.getByTestId("tab-missions").click();

    // Wait for connection, then inject mission directly into store
    await expect(page.getByTestId("connection-status")).toContainText("Online");
    await injectMission(page, {
      id: "task-undo-test",
      title: "Task for undo test",
      priority: "high",
    });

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
    await page.getByTestId("tab-missions").click();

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
