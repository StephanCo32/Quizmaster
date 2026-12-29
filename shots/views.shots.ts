import { randomUUID } from "node:crypto";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { STARTER_ITEMS } from "../src/lib/hammer/items";
import { GAMES, type RecordedKind } from "../src/lib/party-game/games";
import { STARTER_LISTS } from "../src/lib/rangelei/starters";
import { addRounds, captionBy, join, openParty, PLAYERS } from "../e2e/quizmaster-steps";
import { closeRooms, createHost, createRoom, visit } from "../e2e/support";

test.afterEach(closeRooms);

const LAPTOP = { width: 1366, height: 768 };

async function shoot(game: string, views: { host?: Page; player?: Page; display?: Page }) {
    for (const [view, page] of Object.entries(views)) {
        // Let entrances and countdowns settle.
        await page.waitForTimeout(800);
        await page.screenshot({ path: `screenshots/${game}-${view}.png` });
    }
}

// A Lobby with eight Players and the TV; `prepare` runs on the Host page before the game is chosen.
async function lobby(browser: Browser, prepare?: (host: Page) => Promise<void>) {
    const account = await createHost();
    const room = createRoom(browser, undefined, 2);
    const host = await room.open("host", "desk", account.cookie);
    await host.setViewportSize(LAPTOP);
    await prepare?.(host);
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
    for (const name of PLAYERS) phones.push(await join(room, code, name));
    await expect(host.getByRole("list", { name: "Spieler in der Lobby" }).getByRole("listitem")).toHaveCount(8);
    return { room, host, tv, phones };
}

async function start(host: Page, kind: RecordedKind) {
    await host.getByRole("button", { name: GAMES[kind].start }).click();
    await host.waitForURL(new RegExp(`/host/${kind}/`));
}

test("start page", async ({ browser }) => {
    const room = createRoom(browser, undefined, 2);
    const phone = await room.open("player", "phone");
    await visit(phone, "/");
    const desk = await room.open("laptop", "desk");
    await desk.setViewportSize(LAPTOP);
    await visit(desk, "/");
    await shoot("start", { player: phone, host: desk });
});

test("blubb", async ({ browser }) => {
    const room = createRoom(browser, undefined, 2);
    const phone = await room.open("player", "phone");
    const desk = await room.open("laptop", "desk");
    await desk.setViewportSize(LAPTOP);
    for (const page of [phone, desk]) {
        await visit(page, "/blubb");
        await page.getByRole("button", { name: "Losblubbern" }).click();
    }
    await shoot("blubb", { player: phone, host: desk });
});

test("lobby", async ({ browser }) => {
    const { host, tv, phones } = await lobby(browser);
    await shoot("lobby", { host, display: tv, player: phones[0] });
});

test("quizmaster", async ({ browser }) => {
    const account = await createHost({ contentAdmin: true });
    const room = createRoom(browser, undefined, 2);
    const { host, tv, party, templates } = await openParty(room, account);
    await host.setViewportSize(LAPTOP);
    const phones: Page[] = [];
    for (const name of PLAYERS) phones.push(await join(room, party.party_code, name));
    await Promise.all(phones.map((phone) => phone.getByRole("button", { name: /ich bin bereit/i }).click()));
    await addRounds(host, templates);
    await host.getByRole("button", { name: /schreiben starten/i }).click();
    await phones[0].getByLabel("Bildunterschrift").fill(captionBy(PLAYERS[0]));
    await shoot("quizmaster", { host, display: tv, player: phones[0] });
});

test("duell", async ({ browser }) => {
    const { host, tv, phones } = await lobby(browser, async (page) => {
        await visit(page, "/host/duell/fragen");
        const csv =
            "Frage;Antwort;Einheit;Hinweis 1;Hinweis 2\r\nWie viele Knochen hat ein erwachsener Mensch?;206;Knochen;Ein Baby hat mehr.;Über 100.\r\n";
        await page
            .getByLabel("CSV importieren")
            .setInputFiles({ name: "fragen.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
        await expect(page.getByRole("status")).toContainText("1 Frage importiert");
    });
    await start(host, "duell");
    await host.getByRole("button", { name: "Nehmen" }).first().click();
    await host.getByRole("button", { name: "Von allen einziehen" }).click();
    await host.getByRole("button", { name: "Frage zeigen" }).click();
    await host.getByRole("button", { name: "Hinweis 1 zeigen" }).click();
    await expect(tv.locator(".duel-hints li")).toHaveCount(1);
    await shoot("duell", { host, display: tv, player: phones[0] });
});

test("zeit", async ({ browser }) => {
    const { host, tv, phones } = await lobby(browser);
    await start(host, "zeit");
    await host.getByRole("button", { name: "Runde 1 starten" }).click();
    const buzzer = phones[0].getByRole("button", { name: "Buzzer" });
    await expect(buzzer).toBeEnabled();
    await buzzer.hover();
    await phones[0].mouse.down();
    await expect(tv.getByRole("timer")).toBeVisible();
    await tv.waitForTimeout(3000);
    await shoot("zeit", { host, display: tv, player: phones[0] });
});

test("leitung", async ({ browser }) => {
    const { host, tv, phones } = await lobby(browser);
    await start(host, "leitung");
    await host.getByRole("combobox", { name: "Thema" }).selectOption({ index: 1 });
    await host.getByRole("button", { name: "Thema 1 starten" }).click();
    await expect(tv.getByRole("heading", { level: 1 })).toBeVisible();
    await shoot("leitung", { host, display: tv, player: phones[0] });
});

test("hammer", async ({ browser }) => {
    const { host, tv, phones } = await lobby(browser);
    await start(host, "hammer");
    await host.getByRole("button", { name: `Aufrufen: ${STARTER_ITEMS[0].title}` }).click();
    await phones[1].getByRole("button", { name: "1 € bieten" }).click();
    await expect(phones[1].getByText("Du führst!")).toBeVisible();
    await shoot("hammer", { host, display: tv, player: phones[0] });
});

test("rangelei", async ({ browser }) => {
    const { host, tv, phones } = await lobby(browser);
    await start(host, "rangelei");
    await host.getByRole("button", { name: `Spielen: ${STARTER_LISTS[0].title}` }).click();
    await expect(tv.getByRole("list", { name: "Auswahl" })).toBeVisible();
    // The phone of whoever is on turn has something to choose.
    let turn = 0;
    await expect
        .poll(async () => {
            for (const [index, phone] of phones.entries())
                if (await phone.getByRole("list", { name: "Auswahl" }).getByRole("button").first().isEnabled())
                    turn = index;
            return true;
        })
        .toBe(true);
    await shoot("rangelei", { host, display: tv, player: phones[turn] });
});

test("wall", async ({ browser }) => {
    const { host, tv, phones } = await lobby(browser);
    await start(host, "wall");
    let turn = phones[0];
    await expect
        .poll(async () => {
            for (const phone of phones) if (await phone.getByText("Du bist dran!").isVisible()) turn = phone;
            return turn.getByText("Du bist dran!").isVisible();
        })
        .toBe(true);
    await shoot("wall", { host, display: tv, player: turn });
});
