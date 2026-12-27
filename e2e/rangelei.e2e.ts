import { randomUUID } from "node:crypto";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { fits, type HostAction, type HostView } from "../src/lib/rangelei/game";
import { STARTER_LISTS } from "../src/lib/rangelei/starters";
import { join } from "./quizmaster-steps";
import { closeRooms, createHost, createRoom, expectFitsScreen, expectNoSidewaysScroll, outage, visit } from "./support";

test.afterEach(closeRooms);

const NAMES = ["Anna", "Ben", "Carla", "David", "Emre", "Frieda", "Gustav", "Hannelore"];
const [films] = STARTER_LISTS;

// A Lobby with its Players, the TV and "Rangelei" chosen.
async function openGame(browser: Browser, names: string[], setup?: (page: Page, name: string) => Promise<void>) {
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
    for (const name of names) phones.push(await join(room, code, name, setup && ((page) => setup(page, name))));
    await expect(host.getByRole("list", { name: "Spieler in der Lobby" }).getByRole("listitem")).toHaveCount(
        names.length,
    );
    await host.screenshot({ path: "test-results/rangelei-lobby.png" });
    await host.getByRole("button", { name: "Rangelei starten" }).click();
    await host.waitForURL(/\/host\/rangelei\//);
    for (const phone of phones) await expect(phone.getByText("Du bist dabei!")).toBeVisible();
    const gameId = host.url().split("/").pop()!;
    const view = async () => (await (await host.request.get(`/api/rangelei/games/${gameId}`)).json()) as HostView;
    const act = async (action: HostAction) =>
        expect((await host.request.post(`/api/rangelei/games/${gameId}`, { data: action })).ok()).toBe(true);
    return { room, host, tv, phones, code, gameId, view, act };
}

// An entry from the selection with a place where it belongs, or one where it does not.
function move(game: HostView, right: boolean) {
    const { list, ranking, offered } = game.round!;
    for (const id of offered)
        for (let slot = 0; slot <= ranking.length; slot++)
            if (fits(list, ranking, id, slot) === right)
                return { id, slot, name: list.entries.find((entry) => entry.id === id)!.name };
    throw new Error("no such move");
}

// The phone of whoever is on turn.
async function onTurn(game: HostView, phones: Page[]) {
    const player = game.players.find((p) => p.id === game.round!.turn.playerId)!;
    return { player, phone: phones[NAMES.indexOf(player.name)] };
}

async function place(phone: Page, choice: ReturnType<typeof move>) {
    const options = phone.getByRole("list", { name: "Auswahl" });
    await options.getByRole("button", { name: choice.name, exact: true }).click();
    await phone
        .getByRole("button", { name: /^Hier:/ })
        .nth(choice.slot)
        .click();
}

const row = (host: Page, name: string) => host.getByRole("row").filter({ hasText: name });

test("eight Players rank in a Rangelei", async ({ browser }) => {
    const { host, tv, phones, gameId, view, act } = await openGame(browser, NAMES);
    await expect(host.getByRole("row")).toHaveCount(8);
    await expect(tv.getByText("Der Host sucht eine Liste aus.")).toBeVisible();
    await expectFitsScreen(tv);

    await host.getByRole("button", { name: `Spielen: ${films.title}` }).click();
    await expect(tv.getByRole("heading", { name: films.title })).toBeVisible();
    await expect(tv.getByText(`Noch ${films.entries.length - 9} in der Reserve`)).toBeVisible();
    const offered = tv.getByRole("list", { name: "Auswahl" }).getByRole("listitem");
    await expect(offered).toHaveCount(8);
    let game = await view();
    let { player, phone } = await onTurn(game, phones);
    await expect(phone.getByText("Du bist dran!")).toBeVisible();

    // Everybody sees the same selection, and nobody but the Host a value.
    const selection = await offered.allInnerTexts();
    for (const other of phones) {
        if (other === phone) continue;
        await expect(other.getByRole("list", { name: "Auswahl" }).getByRole("button").first()).toBeDisabled();
        expect(await other.getByRole("list", { name: "Auswahl" }).getByRole("button").allInnerTexts()).toEqual(
            selection,
        );
    }
    const shown = await (await tv.request.get(`/api/rangelei/screen/${gameId}`)).text();
    expect(shown).not.toContain("Mrd.");
    await expect(host.getByRole("list", { name: "Auswahl mit Werten" }).getByText(/Mrd\./).first()).toBeVisible();

    const good = move(game, true);
    await place(phone, good);
    await expect(tv.getByRole("heading", { name: `${player.name} überlegt: ${good.name} …` })).toBeVisible();
    await phone.screenshot({ path: "test-results/rangelei-phone-choosing.png" });
    await host.screenshot({ path: "test-results/rangelei-host-turn.png" });
    await phone.getByRole("button", { name: "Festlegen" }).click();
    await expect(tv.getByRole("heading", { name: "Stimmt das?" })).toBeVisible();
    await expectFitsScreen(tv);
    await tv.screenshot({ path: "test-results/rangelei-tv-asked.png" });
    // Everything the Host needs for a turn fits a laptop with eight Players.
    await expect(host.getByRole("button", { name: "Auflösen" })).toBeInViewport({ ratio: 1 });
    await expect(host.getByRole("button", { name: "Ein Leben weniger: Hannelore" })).toBeInViewport({ ratio: 1 });
    await host.getByRole("button", { name: "Auflösen" }).click();
    await expect(tv.getByRole("heading", { name: `Richtig! ${player.name} bleibt heil.` })).toBeVisible();
    await expect(tv.getByRole("list", { name: "Rangliste" }).getByRole("listitem")).toHaveCount(2);
    await expect(tv.getByText(`Noch ${films.entries.length - 10} in der Reserve`)).toBeVisible();
    await expect(offered).toHaveCount(8);

    // A wrong place costs a life, and the entry goes back to the selection.
    await host.getByRole("button", { name: "Weiter", exact: true }).click();
    await expect.poll(async () => (await view()).round!.turn.number).toBe(2);
    game = await view();
    ({ player, phone } = await onTurn(game, phones));
    const bad = move(game, false);
    await place(phone, bad);
    await phone.getByRole("button", { name: "Festlegen" }).click();
    await host.getByRole("button", { name: "Auflösen" }).click();
    await expect(tv.getByRole("heading", { name: `Falsch! ${player.name} verliert ein Leben.` })).toBeVisible();
    await expect(row(host, player.name).getByRole("img", { name: "2 Leben" })).toBeVisible();
    await expect(offered.filter({ hasText: bad.name })).toHaveCount(1);
    expect(await (await tv.request.get(`/api/rangelei/screen/${gameId}`)).text()).not.toContain("Mrd.");
    await tv.screenshot({ path: "test-results/rangelei-tv-wrong.png" });
    await host.screenshot({ path: "test-results/rangelei-host-wrong.png" });
    await phone.screenshot({ path: "test-results/rangelei-phone-wrong.png" });

    // The Host takes the turn back.
    await host.getByRole("button", { name: "Zug zurück" }).click();
    await expect(row(host, player.name).getByRole("img", { name: "3 Leben" })).toBeVisible();
    await expect(phone.getByText("Du bist dran!")).toBeVisible();

    // Values are uncovered only on the Host's word.
    await host.getByRole("button", { name: "Werte im Ranking: Verdeckt" }).click();
    await expect(
        tv
            .getByRole("list", { name: "Rangliste" })
            .getByText(/Mrd\. \$/)
            .first(),
    ).toBeVisible();

    // The whole list is sorted: a ranking that long still fits the TV.
    for (;;) {
        game = await view();
        const { turn, offered: left } = game.round!;
        if (!left.length) break;
        const next = move(game, true);
        await act({ type: "lock", turn: turn.number, entryId: next.id, slot: next.slot });
        await act({ type: "resolve", turn: turn.number });
        if (left.length > 1) await act({ type: "next", turn: turn.number });
    }
    await expect(tv.getByRole("list", { name: "Rangliste" }).getByRole("listitem")).toHaveCount(films.entries.length);
    for (const item of await tv.getByRole("list", { name: "Rangliste" }).getByRole("listitem").all())
        await expect(item).toBeInViewport({ ratio: 1 });
    await expect(tv.getByRole("heading", { name: /^Unentschieden:/ })).toBeVisible();
    await expect
        .poll(() => tv.locator(".rank-board").evaluate((el) => el.scrollHeight - el.clientHeight))
        .toBeLessThanOrEqual(0);
    await tv.screenshot({ path: "test-results/rangelei-tv-full.png" });

    // The played list stays away, and the next round starts everybody with full lives.
    await host.getByRole("button", { name: "Nächste Liste" }).click();
    await expect(host.getByRole("button", { name: `Spielen: ${films.title}` })).toHaveCount(0);
    await host.getByRole("button", { name: `Spielen: ${STARTER_LISTS[1].title}` }).click();
    await expect(tv.getByRole("heading", { name: STARTER_LISTS[1].title })).toBeVisible();

    // Down to two, and one of them slips.
    game = await view();
    ({ player } = await onTurn(game, phones));
    const survivor = game.players.find((p) => p.id !== player.id)!;
    for (const other of game.players) {
        if (other.id === survivor.id) continue;
        await act({ type: "lives", playerId: other.id, lives: other.id === player.id ? 1 : 0 });
    }
    const last = move(await view(), false);
    await act({ type: "lock", turn: 1, entryId: last.id, slot: last.slot });
    await host.getByRole("button", { name: "Auflösen" }).click();
    await expect(tv.getByRole("heading", { name: `${survivor.name} gewinnt!` })).toBeVisible();
    await expect(phones[0].getByText(`${survivor.name} gewinnt!`)).toBeVisible();
    await tv.screenshot({ path: "test-results/rangelei-tv-winner.png" });
    await expectNoSidewaysScroll(host, ...phones);

    await host.setViewportSize({ width: 390, height: 844 });
    await expectNoSidewaysScroll(host);
    await host.screenshot({ path: "test-results/rangelei-host-phone.png", fullPage: true });
});

test("a Rangelei survives reloads, double taps, dead Wi-Fi and the clock", async ({ browser }) => {
    let wifi!: Awaited<ReturnType<typeof outage>>;
    const names = NAMES.slice(0, 3);
    const { host, tv, phones, view, act } = await openGame(browser, names, async (page, name) => {
        if (name === "Carla") wifi = await outage(page);
    });
    await wifi.down();
    await host.getByRole("button", { name: `Spielen: ${films.title}` }).dblclick();
    await expect(tv.getByRole("heading", { name: films.title })).toBeVisible();
    await wifi.up();
    await expect(phones[2].getByRole("list", { name: "Auswahl" })).toBeVisible({ timeout: 30_000 });
    expect((await view()).rounds).toBe(1);

    // What was tapped is still there after a reload.
    let game = await view();
    const turn = await onTurn(game, phones);
    const { phone } = turn;
    let { player } = turn;
    const good = move(game, true);
    await place(phone, good);
    await expect.poll(async () => (await view()).round!.turn.slot).toBe(good.slot);
    await phone.reload({ waitUntil: "networkidle" });
    await expect(phone.getByRole("heading", { name: good.name })).toBeVisible();
    await phone.getByRole("button", { name: "Festlegen" }).dblclick();
    await expect(tv.getByRole("heading", { name: "Stimmt das?" })).toBeVisible();
    await host.getByRole("button", { name: "Auflösen" }).dblclick();
    await expect(tv.getByRole("heading", { name: /^Richtig!/ })).toBeVisible();
    await tv.reload({ waitUntil: "networkidle" });
    await expect(tv.getByRole("list", { name: "Rangliste" }).getByRole("listitem")).toHaveCount(2);
    await host.reload({ waitUntil: "networkidle" });
    await host.getByRole("button", { name: "Weiter", exact: true }).dblclick();
    await expect.poll(async () => (await view()).round!.turn.number).toBe(2);

    // Nothing tapped when the time is up: that costs a life.
    const settings = (await view()).settings;
    await act({ type: "settings", settings: { ...settings, seconds: 5 } });
    await act({ type: "skip", turn: 2 });
    game = await view();
    ({ player } = await onTurn(game, phones));
    await expect(tv.getByRole("heading", { name: `Zeit um! ${player.name} verliert ein Leben.` })).toBeVisible({
        timeout: 20_000,
    });
    await expect(row(host, player.name).getByRole("img", { name: "2 Leben" })).toBeVisible();

    // The Host takes a Player out and lets them back in.
    await host.getByRole("button", { name: "Rausnehmen: Carla" }).click();
    await expect(tv.getByRole("list", { name: "Spieler" }).getByRole("listitem")).toHaveCount(2);
    await host.getByRole("button", { name: "Wieder reinholen: Carla" }).click();
    await expect(tv.getByRole("list", { name: "Spieler" }).getByRole("listitem")).toHaveCount(3);

    // Own lists: typed in, and read from a file.
    await host.getByRole("link", { name: "Listen", exact: true }).click();
    await expect(host.getByRole("heading", { name: "Neue Liste" })).toBeVisible();
    await host.waitForLoadState("networkidle");
    await host.getByLabel("Name der Liste").fill("Höchste Zimmer");
    await host.getByRole("button", { name: "Speichern" }).click();
    await expect(host.getByRole("status")).toContainText("mindestens 3 Einträge");
    for (const [index, name] of ["Keller", "Flur", "Dach"].entries()) {
        await host.getByLabel(`Eintrag ${index + 1}`, { exact: true }).fill(name);
        await host.getByLabel(`Wert ${index + 1}`).fill(String(index + 1));
    }
    await host.getByRole("button", { name: "Speichern" }).click();
    await expect(host.getByRole("button", { name: "Ändern: Höchste Zimmer" })).toBeVisible();
    const csv = "Liste;Eintrag;Wert\nTiere;Maus;0,02\nTiere;Hund;30\nTiere;Kuh;700\n";
    await host
        .locator('input[accept=".csv,text/csv"]')
        .setInputFiles({ name: "listen.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
    await expect(host.getByRole("status")).toHaveText("1 Liste übernommen.");
    await host.getByRole("button", { name: "Löschen: Tiere" }).click();
    await host.getByRole("button", { name: "Löschen", exact: true }).click();
    await expect(host.getByRole("button", { name: "Ändern: Tiere" })).toHaveCount(0);
    await host.screenshot({ path: "test-results/rangelei-library.png" });
});
