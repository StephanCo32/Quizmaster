import { expect, test } from "@playwright/test";
import { closeRooms, createHost, createRoom, expectNoSidewaysScroll, visit } from "./support";

test.afterEach(closeRooms);

test("a short all-in wins only the matched part, the rest goes to the next best", async ({ browser }) => {
    const account = await createHost();
    const room = createRoom(browser);
    const host = await room.open("host", "phone", account.cookie);
    await visit(host, "/host/duell");
    await host.getByLabel("Spieler (ein Name pro Zeile)").fill("Anna\nBen\nCarla");
    await host.getByRole("button", { name: /spiel starten/i }).click();
    await host.waitForURL(/\/host\/duell\/[0-9a-f-]{36}/);
    await host.waitForLoadState("networkidle");
    const tv = await room.open("tv", "tv");
    await visit(tv, `/display/duell/${host.url().split("/").pop()}`);
    const tile = (name: string) => host.getByRole("listitem", { name, exact: true });
    const money = (name: string) => tv.locator(".duel-players li").filter({ hasText: name }).locator(".duel-money");

    host.once("dialog", (dialog) => void dialog.accept("100"));
    await tile("Anna")
        .getByRole("button", { name: /Geld ändern/ })
        .click();
    await tile("Anna").getByRole("button", { name: "All-in", exact: true }).click();
    for (const name of ["Ben", "Carla"]) {
        await tile(name).getByLabel(`Betrag ${name}`).fill("300");
        await tile(name).getByRole("button", { name: "Setzen" }).click();
    }

    const payout = host.locator(".duel-payout");
    await payout.getByRole("button", { name: "Anna", exact: true }).click();
    await expect(payout.getByText("400 € bleiben im Topf")).toBeVisible();
    await expectNoSidewaysScroll(host);
    await payout.screenshot({ path: "test-results/side-pot.png" });
    await payout.getByRole("button", { name: "300 € an Anna" }).click();

    await expect(money("Anna")).toHaveText("300 €");
    await expect(payout.getByRole("heading", { name: "Wer gewinnt den Rest (400 €)?" })).toBeVisible();
    await expect(payout.getByRole("button", { name: "Anna", exact: true })).toHaveCount(0);
    await payout.getByRole("button", { name: "Carla", exact: true }).click();
    await payout.getByRole("button", { name: "400 € an Carla" }).click();

    await expect(money("Carla")).toHaveText("1.100 €");
    await expect(money("Ben")).toHaveText("700 €");
    await expect(payout).toHaveCount(0);
    expect(room.errors).toEqual([]);
});
