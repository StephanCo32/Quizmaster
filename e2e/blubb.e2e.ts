import { expect, test } from "@playwright/test";
import { closeRooms, createRoom, expectNoSidewaysScroll, visit } from "./support";

test("the bubble shooter is started from the start page and played until it is over", async ({ browser }) => {
    const room = createRoom(browser);
    const phone = await room.open("Anna", "phone");
    await visit(phone, "/");
    await phone.getByRole("link", { name: "Tiefenblubb spielen" }).click();
    await phone.getByRole("button", { name: "Losblubbern" }).click();
    await expectNoSidewaysScroll(phone);
    // Shooting straight up again and again fills the middle until the line is crossed.
    const again = phone.getByRole("button", { name: "Noch einmal" });
    await expect(async () => {
        await phone.keyboard.press("Space");
        await expect(again).toBeVisible({ timeout: 400 });
    }).toPass({ timeout: 120_000, intervals: [50] });
    await phone.screenshot({ path: "test-results/blubb-over.png" });
    await again.click();
    await expect(again).toBeHidden();
    await phone.getByRole("link", { name: "Zur Startseite" }).click();
    await expect(phone.getByRole("heading", { name: "Mitspielen" })).toBeVisible();
    expect(room.errors).toEqual([]);
    await closeRooms();
});
