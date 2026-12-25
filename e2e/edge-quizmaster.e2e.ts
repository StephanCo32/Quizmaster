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
                    if (await phone.getByRole("heading", { name: "Your turn!" }).isVisible()) found = index;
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
        await copycat.getByLabel("Nickname").fill("carla");
        await copycat.getByRole("button", { name: /join lobby/i }).click();
        await expect(copycat.getByText(/already in use/i)).toBeVisible();
    });

    for (const phone of phones) await phone.getByRole("button", { name: /i am ready/i }).click();
    await expect(tv.getByText("8 ready")).toBeVisible();
    await expect(host.getByText(/not ready yet/i)).toBeHidden();
    await expectNoSidewaysScroll(host, ...phones);
    await addRounds(host, templates);
    await host.getByRole("button", { name: /start captioning/i }).click();

    await test.step("a paused timer stops for everyone and runs again", async () => {
        await host.getByRole("button", { name: "Pause timer" }).click();
        await expect(phones[0].getByText(/Paused/)).toBeVisible();
        await host.getByRole("button", { name: "Resume timer" }).click();
        await expect(phones[0].getByText(/Paused/)).toBeHidden();
    });

    for (const [index, phone] of phones.entries()) {
        await phone.getByLabel("Caption").fill(CAPTIONS[index]);
        await phone.getByRole("button", { name: /submit caption/i }).click();
        await expect(phone.getByText("Saved ✓")).toBeVisible();
    }
    await host.reload({ waitUntil: "networkidle" });
    await expect(host.getByRole("button", { name: "Force-skip turn" })).toBeVisible({ timeout: 30_000 });
    // The two identical captions share one letter; the official one comes on top.
    await expect(tv.locator(".display-candidate")).toHaveCount(8);
    await expectFitsScreen(tv);
    await expectNoSidewaysScroll(host, ...phones);

    await test.step("removing the Player whose turn it is does not stall the vote", async () => {
        const turn = await yourTurn(phones);
        await host
            .getByRole("button", {
                name: new RegExp(`remove ${NAMES[turn].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`, "i"),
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
        await voter.getByRole("button", { name: /submit answer/i }).click();
        await expect(voter.getByRole("heading", { name: "Your turn!" })).toBeHidden();
    }
    await revealAll(host);
    await expectFitsScreen(tv);
    await expectNoSidewaysScroll(host, ...phones);
    await host.getByRole("button", { name: "Show results" }).click();
    await expect(tv.getByRole("heading", { name: "Results" })).toBeVisible();
    await expectFitsScreen(tv);
    await host.getByRole("button", { name: "Next round" }).click();

    await test.step("a round nobody votes in still ends", async () => {
        await phones[0].getByLabel("Caption").fill("The only one");
        await phones[0].getByRole("button", { name: /submit caption/i }).click();
        await expect(phones[0].getByText("Saved ✓")).toBeVisible();
        await host.getByRole("button", { name: "Close Captioning" }).click();
        await host.locator(".dialog-actions .broadcast-action").click();
        const skip = host.getByRole("button", { name: "Force-skip turn" });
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
        await host.getByRole("button", { name: "Show results" }).click();
        await host.getByRole("button", { name: "Close round" }).click();
    });

    await host.getByRole("button", { name: /finish game session/i }).click();
    await expect(tv.getByText("Session complete")).toBeVisible();
    await expectFitsScreen(tv);
    await expectNoSidewaysScroll(host, ...phones);
    expect(room.errors).toEqual([]);
});

test("the Host opens the display from the control view and stays signed in", async ({ browser }) => {
    const room = createRoom(browser);
    const { host, party } = await openParty(room, await createHost({ contentAdmin: true }));

    const opened = host.waitForEvent("popup");
    await host.getByRole("button", { name: "Open display" }).click();
    const display = await opened;
    await display.waitForURL(`**/display/${party.party_code}`);
    await expect(display.getByRole("heading", { name: "Join the party" })).toBeVisible();

    await host.reload();
    await expect(host.getByRole("button", { name: "Open display" })).toBeVisible();
});
