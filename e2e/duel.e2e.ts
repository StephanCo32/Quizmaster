import { expect, test } from "@playwright/test";
import { closeRooms, createHost, createRoom, expectFitsScreen, expectNoSidewaysScroll, visit } from "./support";
import { createMeter, expectWithinBudget } from "./usage";

const PLAYERS = ["Anna", "Ben", "Carla", "David", "Emre", "Frieda", "Gustav", "Hannelore"];

test.afterEach(closeRooms);

test("eight Players play a Duell um die Geld", async ({ browser }) => {
    const account = await createHost();
    const meter = createMeter();
    const room = createRoom(browser, meter);
    const host = await room.open("host", "desk", account.cookie);

    await visit(host, "/host/duell/fragen");
    const csv =
        "Frage;Antwort;Einheit;Hinweis 1;Hinweis 2\r\nWie viele Knochen hat ein erwachsener Mensch?;206;Knochen;Ein Baby hat mehr.;Über 100.\r\n";
    await host
        .getByLabel("CSV importieren")
        .setInputFiles({ name: "fragen.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
    await expect(host.getByRole("status")).toContainText("1 Frage importiert");

    await visit(host, "/host/duell");
    await host.getByLabel("Spieler (ein Name pro Zeile)").fill(PLAYERS.join("\n"));
    await host.getByRole("button", { name: /spiel starten/i }).click();
    await host.waitForURL(/\/host\/duell\/[0-9a-f-]{36}/);
    await host.waitForLoadState("networkidle");
    const gameId = host.url().split("/").pop()!;

    const tv = await room.open("tv", "tv");
    await visit(tv, `/display/duell/${gameId}`);
    await expect(tv.getByText("Live", { exact: true })).toBeVisible();
    const seat = (name: string) => tv.locator(".duel-players li", { hasText: name });
    await expect(tv.locator(".duel-players li")).toHaveCount(8);

    await host.getByRole("button", { name: "Nehmen" }).first().click();
    await host.getByRole("button", { name: "Von allen einziehen" }).click();
    await expect(tv.getByRole("heading", { name: /Knochen/ })).toBeHidden();
    await host.getByRole("button", { name: "Frage zeigen" }).click();
    await host.getByRole("button", { name: "Hinweis 1 zeigen" }).click();
    await host.getByRole("button", { name: "Hinweis 2 zeigen" }).click();
    await expect(tv.getByRole("heading", { name: /Knochen/ })).toBeVisible();
    await expect(tv.locator(".duel-hints li")).toHaveCount(2);
    await expectFitsScreen(tv);

    const tile = (name: string) => host.getByRole("listitem", { name, exact: true });
    await tile("Carla").getByRole("button", { name: "+100", exact: true }).click();
    await expect(seat("Carla")).toContainText("Einsatz 110 €");
    await tile("Ben").getByRole("button", { name: "Aufgeben" }).click();
    await expect(seat("Ben")).toContainText("Ausgestiegen");
    await tile("Ben").getByRole("button", { name: "Doch dabei" }).click();
    await expect(seat("Ben")).not.toContainText("Ausgestiegen");

    for (const [name, guess] of [
        ["Anna", "200"],
        ["Carla", "207"],
        ["Emre", "300"],
    ]) {
        const field = host.getByLabel(`Schätzung ${name}`);
        await field.fill(guess);
        await field.press("Enter");
        await expect(field).toHaveValue(guess);
    }
    // Written answers must not show before the right one does.
    await expect(tv.locator(".duel-player-guess")).toHaveCount(0);
    await host.getByRole("button", { name: "Antwort aufdecken" }).click();
    await expect(tv.locator(".duel-answer")).toContainText("206");
    await expect(seat("Carla")).toHaveClass(/duel-closest/);
    await expectFitsScreen(tv);

    await host.locator(".duel-payout .broadcast-action").click();
    // Eight antes of 10 plus Carla's 100 go to Carla.
    await expect(seat("Carla").locator(".duel-money")).toHaveText("1.070 €");

    // The Admin can set any balance, also to bring a Player back.
    host.once("dialog", (dialog) => void dialog.accept("0"));
    await tile("David")
        .getByRole("button", { name: /geld ändern/i })
        .click();
    await expect(seat("David")).toContainText("Ausgeschieden");
    host.once("dialog", (dialog) => void dialog.accept("500"));
    await tile("David").getByRole("button", { name: "Wieder einsteigen" }).click();
    await expect(seat("David").locator(".duel-money")).toHaveText("500 €");

    await host.getByRole("button", { name: "Spiel beenden" }).click();
    await expect(tv.getByText("Sieg für")).toBeVisible();
    await expect(tv.getByRole("heading", { name: "Carla" })).toBeVisible();
    await expectFitsScreen(tv);

    expectWithinBudget("duel", meter.read());

    await host.getByRole("link", { name: "Abendwertung" }).click();
    await expect(host.getByRole("heading", { name: "Carla führt den Abend an" })).toBeVisible();
    await expectNoSidewaysScroll(host);
    expect(room.errors).toEqual([]);
});

test("own categories, the wheel and own chip values", async ({ browser }) => {
    const account = await createHost();
    const room = createRoom(browser);
    const host = await room.open("host", "desk", account.cookie);

    await visit(host, "/host/duell/fragen");
    await host.getByLabel("Neue Kategorie").fill("Leerfach");
    await host.getByRole("button", { name: "Anlegen" }).click();
    await expect(host.getByRole("button", { name: "Kategorie löschen: Leerfach" })).toBeVisible();
    const csv =
        "Frage;Antwort;Kategorie;Erklärung\r\nWie viele Beine hat eine Spinne?;8;Natur;Spinnen sind keine Insekten.\r\nWie viele Spieler hat ein Fußballteam?;11;Sport;Elf inklusive Torwart.\r\nWie viele Ringe hat die Olympiaflagge?;5;Sport;Elf steht hier nicht, es sind fünf Ringe.\r\n";
    await host
        .getByLabel("CSV importieren")
        .setInputFiles({ name: "fragen.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
    await expect(host.getByRole("status")).toContainText("3 Fragen importiert");

    await visit(host, "/host/duell");
    await host.getByLabel("Spieler (ein Name pro Zeile)").fill("Anna\nBen");
    // Purple and yellow are off until somebody wants them.
    await expect(host.getByLabel("Lila benutzen")).not.toBeChecked();
    await host.getByLabel("Weiß benutzen").uncheck();
    await host.getByLabel("Wert Schwarz").fill("200");
    await host.getByRole("button", { name: /spiel starten/i }).click();
    await host.waitForURL(/\/host\/duell\/[0-9a-f-]{36}/);
    await host.waitForLoadState("networkidle");

    const tv = await room.open("tv", "tv");
    await visit(tv, `/display/duell/${host.url().split("/").pop()}`);
    await expect(tv.getByText("Live", { exact: true })).toBeVisible();

    await host.getByRole("button", { name: "Glücksrad drehen" }).click();
    await expect(tv.getByRole("img", { name: "Glücksrad" })).toBeVisible();
    // Only categories that still have a question are on the wheel.
    await expect(tv.locator(".duel-wheel text")).toHaveText(["Natur", "Sport"]);
    await expect(tv.locator(".duel-question")).toHaveCount(0);
    const chosen = await tv.locator(".duel-wheel-result").innerText();
    await expectFitsScreen(tv);
    // The explanation is for the Host alone.
    await expect(host.locator(".duel-explanation")).toContainText(chosen === "Natur" ? "Insekten" : "Elf");
    await host.getByRole("button", { name: "Frage zeigen" }).click();
    await expect(tv.getByText(chosen === "Natur" ? "Insekten" : "Elf")).toHaveCount(0);
    await expect(tv.locator(".duel-category")).toHaveText(new RegExp(chosen, "i"));
    await expect(
        tv.getByRole("heading", { name: chosen === "Natur" ? /Spinne/ : /Fußballteam|Olympiaflagge/ }),
    ).toBeVisible();

    const anna = host.getByRole("listitem", { name: "Anna", exact: true });
    await anna.getByRole("button", { name: "+200", exact: true }).click();
    await anna.getByRole("button", { name: "+25", exact: true }).click();
    await expect(anna.locator(".duel-chip-button")).toHaveCount(4);
    await expect(tv.locator(".duel-players li", { hasText: "Anna" })).toContainText("Einsatz 225 €");
    await expectNoSidewaysScroll(host);
});

test("a played question stays away from the next game unless the Admin allows it", async ({ browser }) => {
    const account = await createHost();
    const room = createRoom(browser);
    const host = await room.open("host", "desk", account.cookie);

    await visit(host, "/host/duell/fragen");
    const csv = "Frage;Antwort\r\nWie viele Beine hat eine Spinne?;8\r\n";
    await host
        .getByLabel("CSV importieren")
        .setInputFiles({ name: "fragen.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
    await expect(host.getByRole("status")).toContainText("1 Frage importiert");

    const start = async () => {
        await visit(host, "/host/duell");
        await host.getByLabel("Spieler (ein Name pro Zeile)").fill("Anna\nBen");
        await host.getByRole("button", { name: /spiel starten/i }).click();
        await host.waitForURL(/\/host\/duell\/[0-9a-f-]{36}/);
        await host.waitForLoadState("networkidle");
    };
    const draw = host.getByRole("button", { name: "Zufällige Frage" });
    await start();
    await draw.click();
    await host.getByRole("button", { name: "Frage zeigen" }).click();
    await expect(host.getByText("Gespeichert")).toBeVisible();

    await start();
    await expect(draw).toBeDisabled();
    await expect(host.getByText(/waren schon dran/)).toBeVisible();
    await host.locator("summary").click();
    await host.getByLabel("Fragen aus früheren Spielen dürfen wieder drankommen").check();
    await expect(draw).toBeEnabled();

    await visit(host, "/host/duell/fragen");
    await host.getByRole("button", { name: "Gespielt zurücksetzen" }).click();
    await expect(host.getByRole("status")).toContainText("wieder frisch");
    await start();
    await expect(draw).toBeEnabled();
});
