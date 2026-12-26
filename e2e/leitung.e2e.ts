import { randomUUID } from "node:crypto";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { STARTER_TOPICS } from "../src/lib/leitung/topics";
import { join } from "./quizmaster-steps";
import { closeRooms, createHost, createRoom, expectFitsScreen, expectNoSidewaysScroll, outage, visit } from "./support";

test.afterEach(closeRooms);

const NAMES = ["Anna", "Ben", "Carla", "David", "Emre", "Frieda", "Gustav", "Hannelore"];
const callButton = (phone: Page) => phone.getByRole("button", { name: "ANRUFEN!" });

// A Lobby with its Players, the TV and "Heiße Leitung" chosen.
async function openShow(browser: Browser, names: string[]) {
    const account = await createHost();
    const room = createRoom(browser);
    const host = await room.open("host", "desk", account.cookie);
    await host.setViewportSize({ width: 1366, height: 768 });
    await visit(host, "/host");
    await host.getByRole("button", { name: "Neue Lobby" }).click();
    await host.waitForURL(/\/host\/parties\//);
    const partyId = host.url().split("/").pop()!;
    const code = (await host.getByText(/^Lobby [A-Z0-9]{6}$/).innerText()).split(" ")[1];
    const tv = await room.open("tv", "tv", account.cookie);
    const paired = await tv.request.post("/api/display/session", { data: { partyId, commandId: randomUUID() } });
    expect(paired.ok()).toBe(true);
    await visit(tv, `/display/${code}`);
    const phones: Page[] = [];
    for (const name of names) phones.push(await join(room, code, name));
    await expect(host.getByRole("list", { name: "Spieler in der Lobby" }).getByRole("listitem")).toHaveCount(
        names.length,
    );
    await host.getByRole("button", { name: "Leitung öffnen" }).click();
    await host.waitForURL(/\/host\/leitung\//);
    for (const phone of phones) await expect(callButton(phone)).toBeVisible();
    return { account, room, host, tv, phones, code };
}

// Whoever got through, and their name.
async function connected(phones: Page[]) {
    let found = -1;
    await expect
        .poll(
            async () => {
                const texts = await Promise.all(phones.map((phone) => phone.getByRole("status").innerText()));
                found = texts.findIndex((text) => text.includes("DU BIST DRIN"));
                return found;
            },
            { timeout: 15_000 },
        )
        .toBeGreaterThanOrEqual(0);
    return { phone: phones[found], name: NAMES[found], index: found };
}

const moneyOf = (host: Page, name: string) => host.getByRole("row").filter({ hasText: name }).getByRole("cell").first();

test("eight Players play Heiße Leitung", async ({ browser }) => {
    const { room, host, tv, phones } = await openShow(browser, NAMES);
    await expect(host.getByRole("row")).toHaveCount(8);
    await expect(tv.getByRole("heading", { name: "Gleich geht’s los!" })).toBeVisible();
    await expectFitsScreen(tv);
    await host.screenshot({ path: "test-results/leitung-host-start.png" });

    await host.getByRole("combobox", { name: "Thema" }).selectOption({ label: "Vogel mit 2 „H“ im Namen" });
    await host.getByRole("button", { name: "Thema 1 starten" }).click();
    await expect(tv.getByRole("heading", { name: "Vogel mit 2 „H“ im Namen" })).toBeVisible();
    // The hidden words never reach the TV or a phone.
    await expect(tv.getByText("Habicht")).toHaveCount(0);
    expect(await tv.content()).not.toContain("Habicht");
    await tv.screenshot({ path: "test-results/leitung-tv-covered.png" });
    await phones[0].screenshot({ path: "test-results/leitung-phone.png" });

    // Everybody calls at once; exactly one gets through.
    // A tip shows the first letter and keeps the rest.
    await host.getByRole("button", { name: "Tipp für Habicht" }).click();
    await expect(tv.locator(".hl-hint")).toHaveText(/^H(\s_){6}$/);
    expect(await tv.content()).not.toContain("Habicht");

    // The Host's own sound files stay in the TV's browser.
    await tv.getByRole("button", { name: "Eigene Töne" }).click();
    await tv
        .getByLabel("Richtig")
        .setInputFiles({ name: "kasse.wav", mimeType: "audio/wav", buffer: Buffer.from("keine echte Datei") });
    await expect(tv.getByRole("dialog").getByText("kasse.wav")).toBeVisible();
    await tv.screenshot({ path: "test-results/leitung-tv-sounds.png" });
    await tv.reload({ waitUntil: "networkidle" });
    await tv.getByRole("button", { name: "Eigene Töne" }).click();
    await expect(tv.getByRole("dialog").getByText("kasse.wav")).toBeVisible();
    await tv.getByRole("button", { name: "Schließen" }).click();
    // A broken file must not break the show: the built-in sound takes over.
    await tv
        .getByRole("button", { name: "Ton an" })
        .or(tv.getByRole("button", { name: "Ton aus" }))
        .click();

    // Forced: with half a second to connect, a slow one may already see a taken line.
    await Promise.all(phones.map((phone) => callButton(phone).click({ force: true })));
    const first = await connected(phones);
    await expect(tv.getByText("LEITUNG STEHT!")).toBeVisible();
    await tv.screenshot({ path: "test-results/leitung-tv-flash.png" });
    await first.phone.screenshot({ path: "test-results/leitung-phone-live.png" });
    for (const phone of phones)
        if (phone !== first.phone) await expect(phone.getByRole("status")).toContainText("Besetzt");
    await host.screenshot({ path: "test-results/leitung-host-line.png" });
    // Everything the Host needs fits a laptop with eight Players.
    await expect(host.getByRole("button", { name: "Thema abbrechen" })).toBeInViewport();
    await expect(host.getByRole("slider")).toBeInViewport();
    await expect(host.getByRole("button", { name: "Thema 2 starten" })).toBeInViewport({ ratio: 1 });
    await expect(host.getByRole("button", { name: "Geld ändern: Hannelore" })).toBeInViewport();
    expect(
        await tv.getByRole("heading", { level: 1 }).evaluate((node) => node.scrollWidth - node.clientWidth),
    ).toBeLessThanOrEqual(0);

    // Right: the note flips away and the money is theirs, even after a double click.
    await host
        .getByRole("listitem")
        .filter({ hasText: "Habicht" })
        .getByRole("button", { name: `200 € an ${first.name}` })
        .dblclick();
    await expect(moneyOf(host, first.name)).toHaveText("200 €");
    await expect(tv.getByText("Habicht")).toBeVisible();
    await expect(tv.getByText(`${first.name} · 200 €`)).toBeVisible();

    // Wrong: the caller waits as long as the Host's slider says, the others may call.
    const lock = host.getByRole("slider");
    await lock.fill("120");
    await lock.blur();
    await expect(host.getByText("120 s")).toBeVisible();
    const others = phones.filter((phone) => phone !== first.phone);
    await callButton(others[0]).click();
    await expect(others[0].getByRole("status")).toContainText("DU BIST DRIN", { timeout: 15_000 });
    await host.getByRole("button", { name: "Falsch" }).click();
    await expect(tv.getByText("LEIDER FALSCH!")).toBeVisible();
    await expect(others[0].getByRole("status")).toContainText(/Falsch! Noch 1[12]\d Sekunden/);
    await expect(callButton(others[1])).toBeEnabled();
    await lock.fill("0");
    await lock.blur();
    await expect(callButton(others[0])).toBeEnabled();

    // A wrong tap is taken back.
    await host.getByRole("listitem").filter({ hasText: "Habicht" }).getByRole("button", { name: "Zurück" }).click();
    await expect(moneyOf(host, first.name)).toHaveText("0 €");
    await expect(tv.getByText("Habicht")).toHaveCount(0);

    // Pause, then resolve everything that is left.
    await host.getByRole("button", { name: "Pause" }).click();
    await expect(others[1].getByRole("status")).toHaveText("Kurze Pause.");
    await host.getByRole("button", { name: "Weiter", exact: true }).click();
    await expect(callButton(others[1])).toBeEnabled();
    await tv.waitForTimeout(2500);
    await tv.screenshot({ path: "test-results/leitung-tv-round.png" });
    await host.getByRole("button", { name: "Alle aufdecken" }).click();
    await host.getByRole("dialog").getByRole("button", { name: "Aufdecken" }).click();
    await expect(tv.getByText("Haubentaucher")).toBeVisible();
    await expect(callButton(others[1])).toBeDisabled();

    // Money by hand, and a Player out and in again.
    await host.getByRole("button", { name: "Geld ändern: Anna" }).click();
    await host.getByLabel("Geld in €").fill("75");
    await host.getByRole("button", { name: "Speichern" }).last().click();
    await expect(moneyOf(host, "Anna")).toHaveText("75 €");
    await host.getByRole("button", { name: "Rausnehmen: Ben" }).click();
    await expect(phones[1].getByRole("status")).toHaveText("Du schaust gerade zu.");
    await host.getByRole("button", { name: "Wieder reinholen: Ben" }).click();
    await expect(phones[1].getByRole("status")).not.toHaveText("Du schaust gerade zu.");

    await expect(host.getByRole("button", { name: "Thema 2 starten" })).toBeInViewport();
    await host.screenshot({ path: "test-results/leitung-host-over.png" });
    await host.getByRole("button", { name: "Sendung beenden" }).click();
    await host.getByRole("button", { name: "Beenden", exact: true }).click();
    await expect(tv.getByText("Gewonnen hat")).toBeVisible();
    await expect(phones[0].getByRole("status")).toHaveText("Du hast gewonnen!");
    await expectFitsScreen(tv);
    await tv.screenshot({ path: "test-results/leitung-tv-end.png" });

    await expectNoSidewaysScroll(host, ...phones);
    await host.setViewportSize({ width: 390, height: 844 });
    await expectNoSidewaysScroll(host);

    // The evening counts it, and the topics have a page of their own.
    await host.setViewportSize({ width: 1366, height: 768 });
    await host.getByRole("button", { name: "Spiel wechseln" }).click();
    await expect(host.getByRole("region", { name: "Abendstand" }).getByRole("listitem").first()).toContainText("Anna");
    await expect(host.getByRole("button", { name: "Letzte Leitung weiterspielen" })).toBeVisible();
    await host.getByRole("link", { name: "Themen verwalten" }).click();
    const count = STARTER_TOPICS.length;
    await expect(
        host.getByRole("heading", { name: `${count} Themen, ${count - 1} noch nicht gespielt` }),
    ).toBeVisible();
    await host.locator('input[type="file"]').setInputFiles({
        name: "themen.csv",
        mimeType: "text/csv",
        buffer: Buffer.from("Thema;Begriff 1;Begriff 2;Quelle\nTest mit Ü;Über;Öl;selbst\n", "latin1"),
    });
    await expect(host.getByText("1 Themen übernommen.")).toBeVisible();
    await expect(host.getByText("Über, Öl")).toBeVisible();
    await host.getByRole("button", { name: "Löschen: Test mit Ü" }).click();
    await host.getByRole("button", { name: "Löschen", exact: true }).click();
    await host.getByRole("textbox", { name: "Thema", exact: true }).fill("Eigenes Thema");
    await host.getByLabel("Begriffe", { exact: false }).fill("Eins\nZwei");
    await host.getByRole("button", { name: "Speichern" }).click();
    await expect(host.getByText("Eins, Zwei")).toBeVisible();
    await host.screenshot({ path: "test-results/leitung-themen.png" });
    await expectNoSidewaysScroll(host);
    expect(room.errors).toEqual([]);
});

test("Heiße Leitung survives a lost network and a reload, and a double start starts once", async ({ browser }) => {
    const { room, host, tv, phones, code } = await openShow(browser, ["Anna", "Ben"]);
    await host.getByRole("button", { name: "Thema 1 starten" }).dblclick();
    await expect(callButton(phones[0])).toBeEnabled();
    await expect(host.getByRole("button", { name: "Alle aufdecken" })).toBeVisible();

    let network!: Awaited<ReturnType<typeof outage>>;
    const carla = await join(room, code, "Carla", async (phone) => (network = await outage(phone)));
    await expect(callButton(carla)).toBeEnabled();
    await expect(host.getByRole("row")).toHaveCount(3);

    // A call without network is dialled again until it gets there.
    await network.down();
    await callButton(carla).click();
    await carla.waitForTimeout(1000);
    await network.up();
    await expect(carla.getByRole("status")).toContainText("DU BIST DRIN", { timeout: 20_000 });

    // Reloads keep the line and the seat.
    await carla.reload({ waitUntil: "networkidle" });
    await expect(carla.getByRole("status")).toContainText("DU BIST DRIN");
    await host.reload({ waitUntil: "networkidle" });
    await tv.reload({ waitUntil: "networkidle" });
    await expect(host.getByText("In der Leitung:")).toBeVisible();
    await expect(tv.getByText("In der Leitung:")).toBeVisible();
    await host.getByRole("button", { name: "Auflegen ohne Sperre" }).click();
    await expect(callButton(carla)).toBeEnabled({ timeout: 20_000 });

    // The next topic may start at any time; covered words are asked about first.
    await host.getByRole("button", { name: "Thema 2 starten" }).click();
    await host.getByRole("dialog").getByRole("button", { name: "Starten" }).click();
    await expect(host.getByRole("button", { name: "Thema 3 starten" })).toBeVisible();

    // A cancelled topic counts for nothing.
    await host.getByRole("button", { name: "Thema abbrechen" }).click();
    await host.getByRole("button", { name: "Abbrechen und abziehen" }).click();
    await expect(host.getByRole("button", { name: "Thema 2 starten" })).toBeVisible();
    await expect(carla.getByRole("status")).toContainText("Gleich geht’s los");
    // The failed requests of the outage are expected, crashes are not.
    expect(room.errors).toEqual([]);
});
