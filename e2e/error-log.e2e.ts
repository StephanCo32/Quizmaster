import { expect, test } from "@playwright/test";

test("a crash on a phone lands in the error log", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    const sent = page.waitForResponse("**/api/client-errors");
    await page.evaluate(() => {
        setTimeout(() => {
            throw new Error("Probefehler");
        });
    });
    const response = await sent;
    expect(response.status()).toBe(204);
    expect(response.request().postDataJSON()).toMatchObject({ kind: "error", page: "/" });
});
