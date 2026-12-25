import { expect, test } from "@playwright/test";

test("locations can be added, moved and removed", async ({ page }) => {
  await page.goto("/login");
  await page.getByLabel("Password").fill("e2e household password");
  await page.getByRole("button", { name: "Log in" }).click();
  await page.getByRole("link", { name: "Catalog" }).click();
  await page.getByRole("link", { name: "Edit locations" }).click();

  const names = page.locator(".location-row .name");
  await page.getByLabel("New location").fill("Garage");
  await page.getByRole("button", { name: "Add location" }).click();
  await expect(names.last()).toHaveText("Garage");

  await page.getByRole("button", { name: "Move Garage up" }).click();
  await expect(names.last()).toHaveText("Laundry room");

  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("group", { name: "Garage" }).getByRole("button", { name: "Remove" }).click();
  await expect(names.filter({ hasText: "Garage" })).toHaveCount(0);

  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
