import { expect, test } from "@playwright/test";
import { closeRooms, createRoom, expectNoSidewaysScroll, visit } from "./support";

test("a game against the computer is played on one phone", async ({ browser }) => {
    const room = createRoom(browser);
    const phone = await room.open("Anna", "phone");
    await visit(phone, "/");
    await phone.getByRole("link", { name: "Wall Go gegen den Computer" }).click();
    await phone.getByRole("button", { name: "10", exact: true }).click();
    // Two placements of each side, then the computer answers every move.
    for (let turn = 0; turn < 2; turn++) {
        // The computer takes its time, twice in a row in the middle of placing.
        await expect(phone.getByText("Du bist dran!")).toBeVisible({ timeout: 15_000 });
        await phone.locator("button.wall-square.target").first().click();
        await phone.getByRole("button", { name: "Figur setzen" }).click();
    }
    await expect(phone.getByText("Du bist dran!")).toBeVisible({ timeout: 15_000 });
    await expectNoSidewaysScroll(phone);
    await phone.screenshot({ path: "test-results/wall-solo.png" });
    await visit(phone, "/wall/solo");
    await phone.screenshot({ path: "test-results/wall-levels.png" });
    expect(room.errors).toEqual([]);
    await closeRooms();
});
