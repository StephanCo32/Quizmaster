import { expect, test } from "@playwright/test";
import { closeRooms, createHost, createRoom, expectFitsScreen, expectNoSidewaysScroll, visit } from "./support";

const NAMES = ["Maximiliane-Konsta", "WWWWWWWWWWWWWWWWWW", "Carla", "David", "Emre", "Frieda", "Gustav", "Hanna"];

test.afterEach(closeRooms);

test("Duell with the longest texts, all-ins, a split pot and undo", async ({ browser }) => {
    const account = await createHost();
    const room = createRoom(browser);
    const host = await room.open("host", "desk", account.cookie);

    const question = {
        prompt: "Wie viele Kilometer legt ein durchschnittlicher Mensch in seinem ganzen Leben zu Fuß zurück, wenn man Kindheit, Alltag, Arbeit, Einkaufen, Spaziergänge und auch die Wege innerhalb der eigenen Wohnung alle zusammenrechnet?".slice(
            0,
            300,
        ),
        answer: "120.000",
        unit: "Kilometer",
        category: "",
        hints: Array.from({ length: 6 }, (_, index) =>
            `Hinweis Nummer ${index + 1}: ${"ein ziemlich langer Zusatz zum Nachdenken, ".repeat(3)}`.slice(0, 120),
        ),
    };
    expect((await host.request.post("/api/duel/questions", { data: { questions: [question] } })).ok()).toBe(true);
    const created = await host.request.post("/api/duel/games", {
        data: { title: "Grenzfälle", names: NAMES, startMoney: 1000000 },
    });
    expect(created.ok(), await created.text()).toBe(true);
    const { gameId } = await created.json();
    await visit(host, `/host/duell/${gameId}`);
    const tv = await room.open("tv", "tv");
    await visit(tv, `/display/duell/${gameId}`);

    const tile = (name: string) => host.getByRole("listitem", { name, exact: true });
    const money = (name: string) => tv.locator(".duel-players li", { hasText: name }).locator(".duel-money");
    const saved = () => expect(host.locator(".duel-save")).toHaveText("Gespeichert");

    await host.getByRole("button", { name: "Nehmen" }).first().click();
    await host.getByRole("button", { name: "Frage zeigen" }).click();
    for (let hint = 1; hint <= 6; hint++) await host.getByRole("button", { name: `Hinweis ${hint} zeigen` }).click();
    await expect(tv.locator(".duel-hints li")).toHaveCount(6);
    await expectFitsScreen(tv);
    await expectNoSidewaysScroll(host);

    // Everybody all-in: the biggest numbers the table will see.
    await host.getByLabel("Grundeinsatz").fill("1000000");
    await host.getByRole("button", { name: "Von allen einziehen" }).click();
    await expect(tv.getByText(/All-in/).first()).toBeVisible();
    await expectFitsScreen(tv);

    for (const name of ["Carla", "David", "Emre"]) {
        const field = host.getByLabel(`Schätzung ${name}`);
        await field.fill("120000");
        await field.press("Enter");
    }
    await host.getByRole("button", { name: "Antwort aufdecken" }).click();
    await expect(tv.locator(".duel-answer")).toContainText("120.000");
    await expectFitsScreen(tv);

    await host.locator(".duel-payout .broadcast-action").click();
    // 8.000.000 does not divide by three: nobody loses the spare euros.
    await expect(money("Carla")).toHaveText("2.666.667 €");
    await expect(money("David")).toHaveText("2.666.667 €");
    await expect(money("Emre")).toHaveText("2.666.666 €");

    await host.getByRole("button", { name: "Rückgängig" }).click();
    await expect(money("Carla")).toHaveText("0 €");
    await host.locator(".duel-payout .broadcast-action").click();
    await expect(money("Carla")).toHaveText("2.666.667 €");

    // A reload keeps everything.
    await saved();
    await host.reload({ waitUntil: "networkidle" });
    await expect(tile("Carla")).toContainText("2.666.667 €");

    await host.getByRole("button", { name: "Spiel beenden" }).click();
    await expect(tv.getByText("Sieg für")).toBeVisible();
    await expectFitsScreen(tv);
    expect(room.errors).toEqual([]);
});

test("the ready-made question file imports once and only once", async ({ browser }) => {
    const account = await createHost();
    const room = createRoom(browser);
    const host = await room.open("host", "desk", account.cookie);
    await visit(host, "/host/duell/fragen");

    const file = host.getByLabel("CSV importieren");
    await file.setInputFiles("docs/fragen/schaetzfragen.csv");
    await expect(host.getByText(/^\d+ Fragen importiert\.$/)).toBeVisible();
    await file.setInputFiles("docs/fragen/schaetzfragen.csv");
    await expect(host.getByText("Alle Fragen aus der Datei sind schon vorhanden.")).toBeVisible();
    await expectNoSidewaysScroll(host);

    await visit(host, "/host/abend");
    await expect(host.getByRole("heading", { name: "Heute wurde noch nichts gespielt" })).toBeVisible();
    expect(room.errors).toEqual([]);
});
