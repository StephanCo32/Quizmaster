import { expect, test } from "@playwright/test";
import { addRounds, join, openParty } from "./quizmaster-steps";
import { closeRooms, createHost, createRoom } from "./support";

test.afterEach(closeRooms);

test("a typed caption counts when the time runs out", async ({ browser }) => {
    const account = await createHost({ contentAdmin: true });
    const room = createRoom(browser);
    const { host, party, templates } = await openParty(room, account);
    const anna = await join(room, party.party_code, "Anna");
    const ben = await join(room, party.party_code, "Ben");
    for (const phone of [anna, ben]) await phone.getByRole("button", { name: /ich bin bereit/i }).click();
    await addRounds(host, templates);
    // A short round, so that the test can wait for its end.
    await host.getByRole("button", { name: "Runde bearbeiten" }).first().click();
    await host.getByLabel("Sekunden zum Schreiben").fill("15");
    await host.getByLabel("Sekunden zum Schreiben").press("Enter");
    await expect(host.getByLabel("Sekunden zum Schreiben")).toHaveCount(0);
    await host.getByRole("button", { name: /schreiben starten/i }).click();

    await anna.getByLabel("Bildunterschrift").fill("Typed but never sent");
    await ben.getByLabel("Bildunterschrift").fill("Sent the normal way");
    await ben.getByRole("button", { name: /abschicken|ändern/i }).click();
    await expect(ben.getByText("Gespeichert ✓")).toBeVisible();

    await expect(anna.getByText("Gespeichert ✓")).toBeVisible({ timeout: 20_000 });

    await expect(host.getByRole("button", { name: "Zug überspringen" })).toBeVisible({ timeout: 30_000 });
    await expect(anna.getByRole("heading", { name: /du bist dran!|warte, bis du dran bist/i })).toBeVisible();
    await expect(ben.getByRole("heading", { name: /du bist dran!|warte, bis du dran bist/i })).toBeVisible();
    // Whoever waits can pick a letter already and only has to send it when the turn comes.
    await expect(host.getByRole("button", { name: "Zug überspringen" })).toBeVisible();
    await expect
        .poll(
            async () =>
                (await anna.getByRole("heading", { name: "Du bist dran!" }).isVisible()) ||
                (await ben.getByRole("heading", { name: "Du bist dran!" }).isVisible()),
        )
        .toBe(true);
    const annaFirst = await anna.getByRole("heading", { name: "Du bist dran!" }).isVisible();
    const [first, second] = annaFirst ? [anna, ben] : [ben, anna];
    await second.locator(".vote-letter").first().click();
    await expect(second.getByText("Gemerkt. Schick ab, wenn du dran bist.")).toBeVisible();
    await first.locator(".vote-letter").first().click();
    await first.getByRole("button", { name: /antwort [A-Z] abschicken/i }).click();
    await second.getByRole("button", { name: /antwort [A-Z] abschicken/i }).click();
    await expect(host.getByRole("button", { name: "Ergebnis zeigen" })).toBeVisible();
    expect(room.errors).toEqual([]);
});
