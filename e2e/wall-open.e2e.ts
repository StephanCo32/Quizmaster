import { expect, test } from "@playwright/test";
import { closeRooms, createRoom, expectNoSidewaysScroll, visit } from "./support";

test("two people play a Wall Go without a Host", async ({ browser }) => {
    const room = createRoom(browser);
    const anna = await room.open("Anna", "phone");
    const ben = await room.open("Ben", "phone");

    await visit(anna, "/");
    await anna.getByRole("link", { name: "Wall Go ohne Host" }).click();
    // The start page has a name field too, so wait for the new page before typing.
    await expect(anna.getByRole("heading", { name: "Eigene Runde" })).toBeVisible();
    await anna.getByLabel("Dein Name").fill("Anna");
    await anna.getByRole("button", { name: "Runde öffnen" }).click();
    await expect(anna).toHaveURL(/\/wall\/[A-Z2-9]{6}$/);
    const code = anna.url().slice(-6);
    await expect(anna.getByRole("button", { name: "Warte auf Mitspieler" })).toBeDisabled();

    // Ben types the code on the start page, as for any other round.
    await visit(ben, "/");
    await ben.getByLabel("Lobby-Code").fill(code);
    await ben.getByLabel(/name/i).fill("Ben");
    await ben.locator("form button[type=submit]").click();
    await expect(ben).toHaveURL(new RegExp(`/wall/${code}\\?`));
    await expect(ben.getByLabel("Dein Name")).toHaveValue("Ben");
    await ben.getByRole("button", { name: "Mitspielen" }).click();
    await expect(ben.getByText("Anna startet die Runde.")).toBeVisible();
    // Anna sees him come in without doing anything.
    await expect(anna.getByRole("list", { name: "Dabei" }).getByText("Ben")).toBeVisible({ timeout: 3000 });
    await expect(anna.getByRole("img", { name: new RegExp(`/wall/${code}$`) })).toBeVisible();
    await expectNoSidewaysScroll(anna, ben);
    await anna.screenshot({ path: "test-results/wall-open-waiting.png" });

    await anna.getByRole("button", { name: "Start" }).click();
    await expect(anna.getByText("Du bist dran!")).toBeVisible();
    await expect(ben.getByText("Anna stellt eine Figur auf.")).toBeVisible();
    await anna.getByRole("button", { name: /^A1,/ }).click();
    await expect(ben.getByText("Du bist dran!")).toBeVisible();

    // Without a TV the music plays on the phone.
    await anna.getByRole("button", { name: "Musik aus" }).click();
    await expect(anna.getByRole("button", { name: "Musik an" })).toBeVisible();
    await expectNoSidewaysScroll(anna);

    // A reload keeps the seat.
    await ben.reload();
    await expect(ben.getByText("Du bist dran!")).toBeVisible();
    expect(room.errors).toEqual([]);
    await closeRooms();
});
