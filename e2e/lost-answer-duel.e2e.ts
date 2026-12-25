import { expect, test } from "@playwright/test";
import { closeRooms, createHost, createRoom, visit } from "./support";

test.afterEach(closeRooms);

test("a stake whose answer got lost is booked once, and the taps after it stay", async ({ browser }) => {
    const account = await createHost();
    const room = createRoom(browser);
    const host = await room.open("host", "phone", account.cookie);
    await visit(host, "/host/duell");
    await host.getByLabel("Spieler (ein Name pro Zeile)").fill("Anna\nBen");
    await host.getByRole("button", { name: /spiel starten/i }).click();
    await host.waitForURL(/\/host\/duell\/[0-9a-f-]{36}/);
    await host.waitForLoadState("networkidle");
    const tile = (name: string) => host.getByRole("listitem", { name, exact: true });

    // The server gets the first stake, the phone never hears back.
    let sent = 0;
    await host.route("**/api/duel/games/*", async (route) => {
        if (route.request().method() !== "POST" || sent++ > 0) return route.continue();
        await route.fetch();
        await route.abort();
    });
    await tile("Anna").getByRole("button", { name: "+25", exact: true }).click();
    await tile("Ben").getByRole("button", { name: "+10", exact: true }).click();

    await expect(host.getByText("Gespeichert")).toBeVisible();
    await host.reload({ waitUntil: "networkidle" });
    await expect(tile("Anna").locator(".duel-tile-stake b")).toHaveText("25 €");
    await expect(tile("Ben").locator(".duel-tile-stake b")).toHaveText("10 €");
    await expect(host.getByText("Der Spielstand hat sich geändert")).toHaveCount(0);
});
