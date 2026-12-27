import { expect, test, type Page } from "@playwright/test";
import { addRounds, join, openParty, revealAll } from "./quizmaster-steps";
import { closeRooms, createHost, createRoom, expectFitsScreen, visit } from "./support";

test.afterEach(closeRooms);

async function submit(phone: Page, caption: string) {
    await phone.getByLabel("Bildunterschrift").fill(caption);
    await phone.getByRole("button", { name: /abschicken|ändern/i }).click();
    await expect(phone.getByText("Gespeichert ✓")).toBeVisible();
}

async function vote(phone: Page) {
    await expect(phone.getByRole("heading", { name: "Du bist dran!" })).toBeVisible({ timeout: 30_000 });
    await phone.locator(".vote-letter:not([disabled])").first().click();
    await phone.getByRole("button", { name: /antwort [A-Z] abschicken/i }).click();
    await expect(phone.getByRole("heading", { name: "Du bist dran!" })).toBeHidden();
}

test("a single Player can play a round through", async ({ browser }) => {
    const account = await createHost({ contentAdmin: true });
    const room = createRoom(browser);
    const { host, tv, party, templates } = await openParty(room, account);
    const anna = await join(room, party.party_code, "Anna");
    await anna.getByRole("button", { name: /ich bin bereit/i }).click();
    await addRounds(host, templates);
    await host.getByRole("button", { name: /schreiben starten/i }).click();
    await submit(anna, "All on my own");
    await vote(anna);
    await revealAll(host);
    await host.getByRole("button", { name: "Ergebnis zeigen" }).click();
    await expect(tv.getByRole("heading", { name: "Ergebnis" })).toBeVisible();
    await expectFitsScreen(tv);
    expect(room.errors).toEqual([]);
});

test("identical captions, a latecomer and everyone leaving do not stall a round", async ({ browser }) => {
    const account = await createHost({ contentAdmin: true });
    const room = createRoom(browser);
    const { host, tv, party, templates } = await openParty(room, account);
    const anna = await join(room, party.party_code, "Anna");
    const ben = await join(room, party.party_code, "Ben");
    for (const phone of [anna, ben]) await phone.getByRole("button", { name: /ich bin bereit/i }).click();
    await addRounds(host, templates);
    await host.getByRole("button", { name: /schreiben starten/i }).click();
    await expect(anna.getByLabel("Bildunterschrift")).toBeVisible();

    const late = await room.open("late", "phone");
    await visit(late, `/join/${party.party_code}`);
    await late.getByLabel("Dein Name").fill("Late");
    await late.getByRole("button", { name: /beitreten/i }).click();
    await expect(late.getByText("Diese Lobby nimmt gerade niemanden auf.")).toBeVisible();

    await submit(anna, "Same words");
    await submit(ben, "Same words");
    await expect(tv.locator(".display-candidate")).toHaveCount(2, { timeout: 30_000 });

    // The last caption started the vote. A click made before the Host page knows it is turned down.
    await expect(host.getByRole("button", { name: "Zug überspringen" })).toBeVisible();

    for (const name of ["Anna", "Ben"]) {
        // Exactly: "Bildunterschrift von Anna entfernen" is another button.
        const remove = host.getByRole("button", { name: `${name} entfernen`, exact: true });
        await remove.click();
        await host.locator(".dialog-actions .broadcast-action").click();
        await expect(remove).toHaveCount(0);
    }
    // Nobody is left to vote: the Host can still reveal and finish the round.
    await revealAll(host);
    await host.getByRole("button", { name: "Ergebnis zeigen" }).click();
    await expect(tv.getByRole("heading", { name: "Ergebnis" })).toBeVisible();
    expect(room.errors).toEqual([]);
});
