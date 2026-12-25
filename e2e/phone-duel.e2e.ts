import { expect, test } from "@playwright/test";
import { closeRooms, createHost, createRoom, expectFitsScreen, expectNoSidewaysScroll, visit } from "./support";

test.afterEach(closeRooms);

test("a whole Duell run from a phone: wheel, reload, all-in, split pot, tie and chips", async ({ browser }) => {
    const account = await createHost();
    const room = createRoom(browser);
    const host = await room.open("host", "phone", account.cookie);

    await visit(host, "/host/duell/fragen");
    const csv =
        "Frage;Antwort;Kategorie\r\nWie viele Beine hat eine Spinne?;8;Natur\r\nWie viele Beine hat ein Käfer?;6;Natur\r\n";
    await host
        .getByLabel("CSV importieren")
        .setInputFiles({ name: "fragen.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
    await expect(host.getByRole("status")).toContainText("2 Fragen importiert");

    await visit(host, "/host/duell");
    await host.getByLabel("Spieler (ein Name pro Zeile)").fill("Anna\nBen\nBenedikt-Maximilian");
    await host.getByRole("button", { name: /spiel starten/i }).click();
    await host.waitForURL(/\/host\/duell\/[0-9a-f-]{36}/);
    await host.waitForLoadState("networkidle");
    const gameUrl = host.url();
    const tv = await room.open("tv", "tv");
    await visit(tv, `/display/duell/${gameUrl.split("/").pop()}`);
    await expect(tv.getByText("Live", { exact: true })).toBeVisible();
    const seat = (name: string) =>
        tv.locator(".duel-players li").filter({ has: tv.locator(".duel-name", { hasText: new RegExp(`^${name}$`) }) });
    const tile = (name: string) => host.getByRole("listitem", { name, exact: true });

    // A spin that was tapped by mistake can be taken back.
    await host.getByRole("button", { name: "Glücksrad drehen" }).click();
    await expect(tv.getByRole("img", { name: "Glücksrad" })).toBeVisible();
    await host.getByRole("button", { name: "Rückgängig" }).click();
    await expect(tv.getByRole("img", { name: "Glücksrad" })).toHaveCount(0);

    await host.getByRole("button", { name: "Glücksrad drehen" }).click();
    await host.getByRole("button", { name: "Frage zeigen" }).click();
    await host.getByRole("button", { name: "Von allen einziehen" }).click();
    await tile("Anna").getByRole("button", { name: "All-in", exact: true }).click();
    await tile("Ben")
        .getByRole("button", { name: /All-in mit/ })
        .click();
    await tile("Benedikt-Maximilian").getByRole("button", { name: "Aufgeben" }).click();
    await expect(host.getByText("Gespeichert")).toBeVisible();

    // Typing more than someone has asks before it becomes an all-in.
    await host.getByRole("button", { name: "Rückgängig" }).click();
    await host.getByRole("button", { name: "Rückgängig" }).click();
    await tile("Ben").getByLabel("Betrag Ben").fill("5000");
    host.once("dialog", (dialog) => void dialog.dismiss());
    await tile("Ben").getByRole("button", { name: "Setzen" }).click();
    await expect(tile("Ben").locator(".duel-tile-stake b")).toHaveText("10 €");
    await tile("Ben")
        .getByRole("button", { name: /All-in mit/ })
        .click();
    await tile("Benedikt-Maximilian").getByRole("button", { name: "Aufgeben" }).click();
    await expect(host.getByText("Gespeichert")).toBeVisible();

    // The phone went to sleep and reloads: nothing is lost.
    await host.reload({ waitUntil: "networkidle" });
    await expect(tile("Anna")).toContainText("All-in");
    await expect(tile("Benedikt-Maximilian")).toContainText("Aufgegeben");

    // A guess that was not confirmed with Enter still counts.
    await host.getByLabel("Schätzung Anna").fill("7");
    await host.getByRole("button", { name: "Antwort aufdecken" }).click();
    await expect(seat("Anna").locator(".duel-player-guess")).toContainText("7");
    await expect(host.getByText("Verteile unten den Topf")).toBeVisible();
    await expect(host.getByRole("button", { name: "Runde beenden" })).toBeDisabled();
    await expectNoSidewaysScroll(host);

    // Anna already is the closest; adding Ben splits the pot.
    await host.locator(".duel-payout").getByRole("button", { name: "Ben", exact: true }).click();
    await host.locator(".duel-payout .broadcast-action").click();
    await expect(seat("Anna").locator(".duel-money")).toHaveText("1.005 €");
    await expect(seat("Ben").locator(".duel-money")).toHaveText("1.005 €");

    // Emptying a chip value to type a new one must not take the chip out of the game.
    await host.locator("summary").click();
    await host.getByLabel("Wert Rot").fill("");
    await host.getByLabel("Wert Rot").blur();
    await expect(host.getByLabel("Wert Rot")).toHaveValue("5");
    await expect(tile("Anna").getByRole("button", { name: "+5", exact: true })).toBeVisible();

    await host.getByRole("button", { name: "Spiel beenden" }).click();
    await expect(tv.getByRole("heading", { name: "Anna & Ben" })).toBeVisible();
    const places = () =>
        tv.locator(".duel-finale li span").evaluateAll((spans) => spans.map((span) => span.getAttribute("data-place")));
    await expect.poll(places).toEqual(["1", "1", "3"]);
    await expectFitsScreen(tv);

    await visit(host, "/host/duell");
    await expect(host.getByText("1 Frage gespielt")).toBeVisible();
    await expectNoSidewaysScroll(host);
    expect(room.errors).toEqual([]);
});
