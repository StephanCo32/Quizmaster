import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { join } from "./quizmaster-steps";
import { closeRooms, createHost, createRoom, expectFitsScreen, expectNoSidewaysScroll, visit } from "./support";

test.afterEach(closeRooms);

test("one Lobby, three games: phones and TV follow the Host's choice", async ({ browser }) => {
    const account = await createHost();
    const room = createRoom(browser);
    const host = await room.open("host", "desk", account.cookie);
    await host.setViewportSize({ width: 1366, height: 768 });
    await visit(host, "/host");
    await host.screenshot({ path: "test-results/host-start-empty.png" });
    await host.getByRole("button", { name: "Neue Lobby" }).click();
    await host.waitForURL(/\/host\/parties\//);
    const party_id = host.url().split("/").pop()!;
    const title = await host.getByText(/^Lobby [A-Z0-9]{6}$/).innerText();
    const party = { party_id, party_code: title.split(" ")[1] };
    // The Lobby opens by itself.
    await expect(host.getByRole("img", { name: /QR-Code zum Beitreten/ })).toBeVisible();
    // An empty Lobby says why the games cannot start yet.
    await expect(host.getByRole("button", { name: "Duell starten" })).toBeDisabled();
    // Duell and Wall Go need two.
    await expect(host.getByText("Noch 2 Spieler nötig")).toHaveCount(2);
    await expect(host.getByText("Noch 1 Spieler nötig")).toHaveCount(4);
    await host.screenshot({ path: "test-results/lobby-empty.png" });

    const tv = await room.open("tv", "tv", account.cookie);
    const paired = await tv.request.post("/api/display/session", {
        data: { partyId: party.party_id, commandId: randomUUID() },
    });
    expect(paired.ok()).toBe(true);
    await visit(tv, `/display/${party.party_code}`);

    const phones: Page[] = [];
    for (const name of ["Anna", "Ben", "Carla"]) phones.push(await join(room, party.party_code, name));
    const inLobby = host.getByRole("list", { name: "Spieler in der Lobby" }).getByRole("listitem");
    await expect(inLobby).toHaveCount(3);
    await expect(host.getByText(/Spieler nötig/)).toHaveCount(0);
    await expect(host.getByRole("button", { name: "Zeitauktion starten" })).toBeInViewport();
    await host.screenshot({ path: "test-results/lobby-host.png" });

    // Zeitauktion: nobody types a name again, and no phone shows a time.
    await host.getByRole("button", { name: "Zeitauktion starten" }).click();
    await host.waitForURL(/\/host\/zeit\//);
    await expect(host.getByRole("row")).toHaveCount(4);
    for (const phone of phones) await expect(phone.getByRole("button", { name: "Buzzer" })).toBeVisible();
    await expect(tv.getByText("Anna")).toBeVisible();
    await expectFitsScreen(tv);
    // Somebody who comes late sits down by themselves.
    const late = await join(room, party.party_code, "David");
    await expect(late.getByRole("button", { name: "Buzzer" })).toBeVisible();
    await expect(host.getByRole("row")).toHaveCount(5);
    await host.getByRole("button", { name: "Runde 1 starten" }).click();
    await expect(phones[0].getByRole("button", { name: "Buzzer" })).toBeEnabled();
    await phones[0].getByRole("button", { name: "Buzzer" }).hover();
    await phones[0].mouse.down();
    await expect(tv.getByRole("timer")).toHaveText(/0:0\d,\d/, { timeout: 10_000 });
    await phones[0].mouse.up();
    await expect(phones[0].getByRole("status")).toHaveText("Runde gewonnen!");
    await expect(phones[0].locator("main")).not.toContainText(/\d:\d\d/);

    // Duell: the phones send everybody to the TV.
    await host.getByRole("button", { name: "Spiel wechseln" }).click();
    await host.getByRole("button", { name: "Duell starten" }).click();
    await host.waitForURL(/\/host\/duell\//);
    await expect(host.getByRole("button", { name: "Von allen einziehen" })).toBeVisible();
    for (const phone of phones)
        await expect(phone.getByText("Schau auf den Fernseher", { exact: false })).toBeVisible();
    await expect(tv.locator(".duel-screen")).toBeVisible();
    await expect(tv.getByText("David")).toBeVisible();

    // And back to Quizmaster, with the same people.
    await host.getByRole("button", { name: "Spiel wechseln" }).click();
    await expect(host.getByRole("button", { name: "Letzte Zeitauktion weiterspielen" })).toBeVisible();
    // Tonight's standing: Anna won the only Zeitauktion round and leaves three behind.
    const standing = (page: Page) => page.getByRole("region", { name: "Abendstand" });
    await expect(standing(host).getByRole("listitem").first()).toHaveText("Anna 3");
    await host.screenshot({ path: "test-results/lobby-standing-host.png" });
    await expect(standing(tv).getByRole("listitem").first()).toHaveText("Anna 3");
    await tv.screenshot({ path: "test-results/lobby-standing-tv.png" });
    await expectFitsScreen(tv);
    // The end of the evening: TV and phones show the podium, and it can be taken back.
    await host.getByRole("button", { name: "Siegerehrung zeigen" }).click();
    for (const screen of [tv, phones[0]]) {
        await expect(screen.getByRole("heading", { name: "Anna gewinnt den Abend!" })).toBeVisible();
        await expect(screen.getByRole("list", { name: "Titel" })).toContainText("Buzzer-Champion");
    }
    await tv.waitForTimeout(4500);
    await tv.screenshot({ path: "test-results/ceremony-tv.png" });
    await phones[0].screenshot({ path: "test-results/ceremony-phone.png" });
    await expectFitsScreen(tv);
    await expectNoSidewaysScroll(...phones);
    await host.getByRole("button", { name: "Siegerehrung beenden" }).click();
    await expect(tv.getByRole("heading", { name: "Anna gewinnt den Abend!" })).toBeHidden();
    await host.getByRole("button", { name: "Quizmaster wählen" }).click();
    await expect(host.getByRole("button", { name: "Spiel wechseln" })).toBeVisible();
    await expect(tv.getByRole("heading", { name: "Macht mit" })).toBeVisible();
    await expect(phones[1].getByRole("button", { name: /bereit/i }).first()).toBeVisible();

    await expectNoSidewaysScroll(host, ...phones);

    // The start page lists the Lobby and can delete it while it is still open.
    await visit(host, "/host");
    await expect(host.getByRole("link", { name: `Lobby ${party.party_code}` })).toBeVisible();
    await host.screenshot({ path: "test-results/host-start.png" });
    await host.setViewportSize({ width: 390, height: 844 });
    await expectNoSidewaysScroll(host);
    await host.getByRole("button", { name: `Lobby ${party.party_code} löschen` }).click();
    await host.getByRole("button", { name: "Löschen", exact: true }).click();
    await expect(host.getByText("Noch keine Lobby.")).toBeVisible();
    expect(room.errors).toEqual([]);
});
