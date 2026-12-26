import { expect, test, type Page } from "@playwright/test";
import { addRounds, join, openParty, revealAll } from "./quizmaster-steps";
import { closeRooms, createHost, createRoom, expectFitsScreen, expectNoSidewaysScroll, visit } from "./support";

// Thirty characters, the longest a nickname can be.
const NAMES = [
    "Maximiliane-Konstanze von Berg",
    "WWWWWWWWWWWWWWWWWWWWWWWWWWWWWW",
    "Ben 🎉🎉🎉",
    "Carla",
    "David",
    "Emre",
    "Frieda",
    "Gustav",
];
// Up to 75 characters: long words and wide letters are the worst case for the TV.
const CAPTIONS = [
    "Donaudampfschifffahrtsgesellschaftskapitaensmuetzenbandschnallenhalterung",
    "WWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW",
    "Wenn der Chef am Freitag um fünf noch schnell eine kurze Frage hat, ohje",
    "🎉🎉🎉🎉🎉🎉🎉🎉🎉🎉 Party, aber keiner hat Chips mitgebracht 🎉🎉🎉🎉🎉",
    "Das war so nicht abgesprochen und ich möchte sofort mit jemandem reden!!",
    "Montagmorgen in einem Bild zusammengefasst, mehr muss man nicht wissen.",
    "Same",
    "same",
];

const yourTurn = async (phones: Page[]) => {
    let found = -1;
    await expect
        .poll(
            async () => {
                for (const [index, phone] of phones.entries())
                    if (await phone.getByRole("heading", { name: "Du bist dran!" }).isVisible()) found = index;
                return found;
            },
            { timeout: 30_000 },
        )
        .toBeGreaterThanOrEqual(0);
    return found;
};

test.afterEach(closeRooms);

test("Quizmaster with long texts, pauses, a removed Player and a reloading Host", async ({ browser }) => {
    const account = await createHost({ contentAdmin: true });
    const room = createRoom(browser);
    const { host, tv, party, templates } = await openParty(room, account);
    const phones: Page[] = [];
    for (const name of NAMES) phones.push(await join(room, party.party_code, name));
    await expectFitsScreen(tv);

    await test.step("a taken nickname is refused with a message", async () => {
        const copycat = await room.open("copycat", "phone");
        await visit(copycat, `/join/${party.party_code}`);
        await copycat.getByLabel("Dein Name").fill("carla");
        await copycat.getByRole("button", { name: /beitreten/i }).click();
        await expect(copycat.getByText(/ist vergeben/i)).toBeVisible();
    });

    for (const phone of phones) await phone.getByRole("button", { name: /ich bin bereit/i }).click();
    await expect(tv.getByText("8 bereit")).toBeVisible();
    await expect(host.getByText(/noch nicht bereit/i)).toBeHidden();
    await expectNoSidewaysScroll(host, ...phones);
    await addRounds(host, templates);
    await host.getByRole("button", { name: /schreiben starten/i }).click();

    await test.step("a paused timer stops for everyone and runs again", async () => {
        await host.getByRole("button", { name: "Zeit anhalten" }).click();
        await expect(phones[0].getByText(/Pause ·/)).toBeVisible();
        await host.getByRole("button", { name: "Zeit weiterlaufen" }).click();
        await expect(phones[0].getByText(/Pause ·/)).toBeHidden();
    });

    for (const [index, phone] of phones.entries()) {
        await phone.getByLabel("Bildunterschrift").fill(CAPTIONS[index]);
        await phone.getByRole("button", { name: /abschicken|ändern/i }).click();
        await expect(phone.getByText("Gespeichert ✓")).toBeVisible();
    }
    await host.reload({ waitUntil: "networkidle" });
    await expect(host.getByRole("button", { name: "Zug überspringen" })).toBeVisible({ timeout: 30_000 });
    // The two identical captions share one letter; the official one comes on top.
    await expect(tv.locator(".display-candidate")).toHaveCount(8);
    await expectFitsScreen(tv);
    await expectNoSidewaysScroll(host, ...phones);

    await test.step("removing the Player whose turn it is does not stall the vote", async () => {
        const turn = await yourTurn(phones);
        await host
            .getByRole("button", {
                name: new RegExp(`${NAMES[turn].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} entfernen`, "i"),
            })
            .click();
        await host.locator(".dialog-actions .broadcast-action").click();
        const remaining = phones.filter((_, index) => index !== turn);
        await yourTurn(remaining);
        phones.splice(turn, 1);
    });

    for (let turn = 0; turn < phones.length; turn++) {
        const voter = phones[await yourTurn(phones)];
        await voter.locator(".vote-letter:not([disabled])").first().click();
        await voter.getByRole("button", { name: /antwort [A-Z] abschicken/i }).click();
        await expect(voter.getByRole("heading", { name: "Du bist dran!" })).toBeHidden();
    }
    await revealAll(host);
    await expectFitsScreen(tv);
    await expectNoSidewaysScroll(host, ...phones);
    await host.getByRole("button", { name: "Ergebnis zeigen" }).click();
    await expect(tv.getByRole("heading", { name: "Ergebnis" })).toBeVisible();
    await expectFitsScreen(tv);
    await host.getByRole("button", { name: "Nächste Runde" }).click();

    await test.step("a round nobody votes in still ends", async () => {
        await phones[0].getByLabel("Bildunterschrift").fill("The only one");
        await phones[0].getByRole("button", { name: /abschicken|ändern/i }).click();
        await expect(phones[0].getByText("Gespeichert ✓")).toBeVisible();
        await host.getByRole("button", { name: "Schreiben beenden" }).click();
        await host.locator(".dialog-actions .broadcast-action").click();
        const skip = host.getByRole("button", { name: "Zug überspringen" });
        await expect
            .poll(
                async () => {
                    if (await skip.isVisible()) await skip.click({ timeout: 2000 }).catch(() => undefined);
                    return host.locator(".reveal-card").count();
                },
                { timeout: 60_000 },
            )
            .toBeGreaterThan(0);
        await revealAll(host);
        await host.getByRole("button", { name: "Ergebnis zeigen" }).click();
        await host.getByRole("button", { name: "Runde abschließen" }).click();
    });

    await host.getByRole("button", { name: /spiel beenden/i }).click();
    await expect(tv.getByText("Spiel beendet")).toBeVisible();
    await expectFitsScreen(tv);
    await expectNoSidewaysScroll(host, ...phones);
    expect(room.errors).toEqual([]);
});

test("the Host opens the display from the control view and stays signed in", async ({ browser }) => {
    const room = createRoom(browser);
    const { host, party } = await openParty(room, await createHost({ contentAdmin: true }));

    // A browser that refuses every tab a script opens still follows the link.
    await host.evaluate(() => (window.open = () => null));
    const opened = host.waitForEvent("popup");
    await host.getByRole("link", { name: "Anzeige öffnen" }).click();
    const display = await opened;
    await display.waitForURL(`**/display/${party.party_code}`);
    await expect(display.getByRole("heading", { name: "Macht mit" })).toBeVisible();

    await host.reload();
    await expect(host.getByRole("link", { name: "Anzeige öffnen" })).toBeVisible();
});
