import { randomUUID } from "node:crypto";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { destinations, openSides, scores, type Side, type WallView } from "../src/lib/wall/game";
import { join } from "./quizmaster-steps";
import { closeRooms, createHost, createRoom, expectFitsScreen, expectNoSidewaysScroll, outage, visit } from "./support";

test.afterEach(closeRooms);

const NAMES = ["Anna", "Ben", "Carla", "David", "Emre", "Frieda", "Gustav", "Hannelore"];
const SIDE_NAMES: Record<Side, string> = { n: "Oben", e: "Rechts", s: "Unten", w: "Links" };
const square = (cell: number) => new RegExp(`^${"ABCDEFG"[cell % 7]}${Math.floor(cell / 7) + 1},`);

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
    // How often a wall may be torn down is the Host's choice.
    await host.getByLabel("Mauer einreißen").selectOption({ label: "2× pro Person" });
    await host.getByRole("button", { name: "Wall Go starten" }).click();
    await host.waitForURL(/\/host\/wall\//);
    for (const phone of phones) await expect(phone.getByRole("group", { name: "Spielfeld" })).toBeVisible();
    const gameId = host.url().split("/").pop()!;
    const view = async () => (await (await host.request.get(`/api/wall/games/${gameId}`)).json()) as WallView;
    const onTurn = async () => {
        const now = await view();
        const name = now.players.find((p) => p.id === now.game!.turn.playerId)!.name;
        return { view: now, game: now.game!, name, phone: phones[NAMES.indexOf(name)] };
    };
    return { room, host, tv, phones, gameId, view, onTurn };
}

// Any move that the rules allow, chosen so that walls pile up and the game ends.
function someMove(view: WallView) {
    const game = view.game!;
    for (const piece of game.pieces.filter((p) => p.owner === game.turn.playerId))
        for (const to of destinations(game.pieces, game.walls, piece).reverse()) {
            const [side] = openSides(game.walls, to);
            if (side) return { piece, to, side };
        }
    return null;
}

async function placeOn(phone: Page, cell: number) {
    await phone.getByRole("button", { name: square(cell) }).click();
    await phone.getByRole("button", { name: "Figur setzen" }).click();
}

async function moveOn(phone: Page, move: NonNullable<ReturnType<typeof someMove>>) {
    await phone.getByRole("button", { name: square(move.piece.at) }).click();
    // Tapping the picked up piece again means: stay here.
    await phone.getByRole("button", { name: square(move.to) }).click();
    await phone.getByRole("button", { name: new RegExp(`${SIDE_NAMES[move.side]}$`) }).click();
}

test("eight in the Lobby, four play a Wall Go from the first piece to the winner", async ({ browser }) => {
    const { host, tv, phones, gameId, view, onTurn } = await openGame(browser, NAMES);
    await expect(phones[4].getByText("Diese Runde schaust du zu.")).toBeVisible();
    await expectFitsScreen(tv);
    await expectNoSidewaysScroll(...phones);
    let turn = await onTurn();
    expect(turn.game.seats).toHaveLength(4);
    expect(turn.game.breakers).toHaveLength(8);
    await expect(turn.phone.getByText("Du bist dran!")).toBeVisible();

    // Eight pieces, two each, in a corner each so that the walls soon part them.
    for (const cell of [0, 6, 48, 42, 41, 47, 7, 1]) {
        turn = await onTurn();
        await expect(turn.phone.getByText("Du bist dran!")).toBeVisible();
        await placeOn(turn.phone, cell);
        await expect.poll(async () => (await view()).game!.turn.number).toBe(turn.game.turn.number + 1);
    }

    turn = await onTurn();
    expect(turn.game.phase).toBe("moving");
    await moveOn(turn.phone, someMove(turn.view)!);
    await turn.phone.screenshot({ path: "test-results/wall-phone-turn.png" });
    await turn.phone.getByRole("button", { name: "Mauer bauen" }).click();
    await expect.poll(async () => Object.keys((await view()).game!.walls).length).toBe(1);
    await tv.screenshot({ path: "test-results/wall-tv-running.png" });

    // The rest of the game on the phones; the Host does nothing.
    for (let move = 0; move < 100; move++) {
        turn = await onTurn();
        if (turn.game.phase === "over") break;
        const next = someMove(turn.view);
        const button = turn.phone.getByRole("button", { name: "Mauer bauen" });
        if (next) {
            await expect(turn.phone.getByText("Du bist dran!")).toBeVisible();
            await moveOn(turn.phone, next);
            await button.click();
        } else await turn.phone.getByRole("button", { name: "Aussetzen" }).click();
        await expect
            .poll(async () => {
                const now = (await view()).game!;
                return now.phase === "over" || now.turn.number > turn.game.turn.number;
            })
            .toBe(true);
    }
    const end = await view();
    expect(end.game!.phase).toBe("over");
    expect(end.game!.aborted).toBe(false);
    const total = scores(
        end.players.map((p) => ({ ...p, token: "" })),
        end.game!,
    ).reduce((sum, score) => sum + score.total, 0);
    expect(total).toBeGreaterThan(0);
    await expect(tv.getByRole("heading", { name: /gewinnt!|Unentschieden:/ })).toBeVisible();
    await expectFitsScreen(tv);
    await tv.screenshot({ path: "test-results/wall-tv-over.png" });
    await host.screenshot({ path: "test-results/wall-host.png" });
    await phones[0].screenshot({ path: "test-results/wall-phone-over.png", fullPage: true });
    await expectNoSidewaysScroll(host, ...phones);

    // A phone starts the next game, and somebody who watched plays.
    await phones[4].getByRole("button", { name: "Noch eine Runde" }).click();
    await expect.poll(async () => (await view()).game!.number).toBe(2);
    const second = (await view()).game!;
    expect(second.seats.filter((id) => !end.game!.seats.includes(id))).toHaveLength(4);
    expect((await tv.request.get(`/api/wall/screen/${gameId}`)).ok()).toBe(true);

    await host.setViewportSize({ width: 390, height: 844 });
    await expectNoSidewaysScroll(host);
});

test("a Wall Go survives reloads, double taps, dead Wi-Fi and the clock", async ({ browser }) => {
    let wifi!: Awaited<ReturnType<typeof outage>>;
    const { host, tv, view, onTurn } = await openGame(browser, NAMES.slice(0, 2), async (page, name) => {
        if (name === "Ben") wifi = await outage(page);
    });
    // Two play with four pieces each, two of them already standing.
    expect((await view()).game!.pieces).toHaveLength(4);
    await wifi.down();
    let turn = await onTurn();
    await turn.phone.getByRole("button", { name: square(0) }).click();
    await turn.phone.getByRole("button", { name: "Figur setzen" }).dblclick();
    await expect.poll(async () => (await view()).game!.pieces.length).toBe(5);
    expect((await view()).game!.turn.number).toBe(2);
    await wifi.up();

    for (const cell of [6, 42, 48]) {
        turn = await onTurn();
        await expect(turn.phone.getByText("Du bist dran!")).toBeVisible({ timeout: 30_000 });
        await placeOn(turn.phone, cell);
        await expect.poll(async () => (await view()).game!.turn.number).toBe(turn.game.turn.number + 1);
    }

    turn = await onTurn();
    await turn.phone.reload({ waitUntil: "networkidle" });
    await moveOn(turn.phone, someMove(turn.view)!);
    await turn.phone.getByRole("button", { name: "Mauer bauen" }).dblclick();
    await expect.poll(async () => Object.keys((await view()).game!.walls).length).toBe(1);
    await host.getByLabel("Mauer einreißen").selectOption({ label: "Aus" });
    await expect.poll(async () => (await view()).settings.breaks).toBe(0);
    await tv.reload({ waitUntil: "networkidle" });
    await expect(tv.getByRole("group", { name: "Spielfeld" })).toBeVisible();

    // Nobody does anything: a wall by chance, then the game is called off.
    await host.getByLabel("Sekunden pro Zug").fill("2");
    await host.getByLabel("Sekunden pro Zug").blur();
    await expect(tv.getByRole("heading", { name: "Spiel abgebrochen." })).toBeVisible({ timeout: 30_000 });
    expect(Object.keys((await view()).game!.walls).length).toBeGreaterThan(1);
    await host.getByRole("button", { name: "Neues Spiel" }).click();
    await expect.poll(async () => (await view()).game!.number).toBe(2);
});
