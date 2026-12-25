import { expect, test } from "@playwright/test";
import { closeRooms, createHost, createRoom, outage, visit } from "./support";

test.afterEach(closeRooms);

test("Duell survives a dead network, a second admin tab and double taps", async ({ browser }) => {
    const account = await createHost();
    const room = createRoom(browser);
    const host = await room.open("host", "desk", account.cookie);

    const question = {
        prompt: "Wie hoch ist der Eiffelturm?",
        answer: "330",
        unit: "m",
        category: "",
        hints: ["Über 100 m."],
    };
    expect((await host.request.post("/api/duel/questions", { data: { questions: [question] } })).ok()).toBe(true);
    const created = await host.request.post("/api/duel/games", {
        data: { title: "Stress", names: ["Anna", "Ben", "Carla"], startMoney: 1000 },
    });
    expect(created.ok()).toBe(true);
    const { gameId } = await created.json();

    const hostWifi = await outage(host);
    await visit(host, `/host/duell/${gameId}`);
    const tv = await room.open("tv", "tv");
    const tvWifi = await outage(tv);
    await visit(tv, `/display/duell/${gameId}`);
    await expect(tv.getByText("Live", { exact: true })).toBeVisible();

    const tile = (name: string) => host.getByRole("listitem", { name, exact: true });
    const seat = (name: string) => tv.locator(".duel-players li", { hasText: name });
    const money = (name: string) => seat(name).locator(".duel-money");

    await host.getByRole("button", { name: "Nehmen" }).first().click();
    await host.getByRole("button", { name: "Frage zeigen" }).click();

    await test.step("a double tap collects the ante once", async () => {
        await host.getByRole("button", { name: "Von allen einziehen" }).dblclick();
        await expect(money("Anna")).toHaveText("990 €");
    });

    await test.step("taps without a network are saved once it is back", async () => {
        await hostWifi.down();
        await tile("Anna").getByRole("button", { name: "+100", exact: true }).click();
        await tile("Ben").getByRole("button", { name: "+100", exact: true }).click();
        await expect(host.getByText(/keine verbindung/i)).toBeVisible();
        await hostWifi.up();
        await expect(money("Anna")).toHaveText("890 €", { timeout: 30_000 });
        await expect(money("Ben")).toHaveText("890 €");
    });

    await test.step("a TV that was offline catches up", async () => {
        await tvWifi.down();
        await expect(tv.getByText("Verbinde...")).toBeVisible();
        await tile("Carla").getByRole("button", { name: "+100", exact: true }).click();
        await tvWifi.up();
        await expect(money("Carla")).toHaveText("890 €", { timeout: 30_000 });
    });

    await test.step("a second, outdated admin tab cannot book money twice", async () => {
        const second = await host.context().newPage();
        await visit(second, `/host/duell/${gameId}`);
        await host.getByRole("button", { name: "Antwort aufdecken" }).click();
        await expect(tv.locator(".duel-answer")).toContainText("330");
        await second
            .getByRole("listitem", { name: "Anna", exact: true })
            .getByRole("button", { name: "+10", exact: true })
            .click();
        await expect(second.getByText(/hat sich geändert/)).toBeVisible();
        await expect(money("Anna")).toHaveText("890 €");
    });

    expect(room.errors).toEqual([]);
});
