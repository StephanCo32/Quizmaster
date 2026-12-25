import { expect, test } from "@playwright/test";
import { closeRooms, createHost, createRoom, expectNoSidewaysScroll, visit } from "./support";

test.afterEach(closeRooms);

test("on a laptop all eight seats of a Duell fit one screen", async ({ browser }) => {
    const account = await createHost();
    const room = createRoom(browser);
    const host = await room.open("host", "desk", account.cookie);
    await host.setViewportSize({ width: 1366, height: 768 });
    await visit(host, "/host/duell");
    await expect(host.getByRole("button", { name: /spiel starten/i })).toBeInViewport({ ratio: 1 });
    await host.screenshot({ path: "test-results/laptop-new-game.png" });
    await host
        .getByLabel("Spieler (ein Name pro Zeile)")
        .fill("Anna\nBen\nCarla\nDavid\nEmre\nFrieda\nGustav\nHannelore");
    await host.getByRole("button", { name: /spiel starten/i }).click();
    await host.waitForURL(/\/host\/duell\/[0-9a-f-]{36}/);
    await host.waitForLoadState("networkidle");
    await host.getByRole("button", { name: "Von allen einziehen" }).click();

    // The last control of the last seat.
    await expect(host.getByLabel("Betrag Hannelore")).toBeInViewport({ ratio: 1 });
    await expectNoSidewaysScroll(host);
    expect(room.errors).toEqual([]);
});
