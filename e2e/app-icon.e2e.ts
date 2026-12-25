import { expect, test } from "@playwright/test";

test("a phone can put the game on its home screen", async ({ page, request }) => {
    await page.goto("/");
    await expect(page.locator('link[rel="manifest"]')).toHaveCount(1);
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(1);

    const manifest = await (await request.get("/manifest.webmanifest")).json();
    expect(manifest.display).toBe("standalone");
    for (const icon of manifest.icons) {
        const response = await request.get(icon.src);
        expect(response.headers()["content-type"]).toBe("image/png");
    }
});
