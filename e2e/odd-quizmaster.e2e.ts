import { expect, test, type Page } from "@playwright/test";
import { addRounds, join, openParty, revealAll } from "./quizmaster-steps";
import { closeRooms, createHost, createRoom, expectFitsScreen, visit } from "./support";

test.afterEach(closeRooms);

async function submit(phone: Page, caption: string) {
    await phone.getByLabel("Caption").fill(caption);
    await phone.getByRole("button", { name: /submit caption/i }).click();
    await expect(phone.getByText("Saved ✓")).toBeVisible();
}

async function vote(phone: Page) {
    await expect(phone.getByRole("heading", { name: "Your turn!" })).toBeVisible({ timeout: 30_000 });
    await phone.locator(".vote-letter:not([disabled])").first().click();
    await phone.getByRole("button", { name: /submit answer/i }).click();
    await expect(phone.getByRole("heading", { name: "Your turn!" })).toBeHidden();
}

test("a single Player can play a round through", async ({ browser }) => {
    const account = await createHost({ contentAdmin: true });
    const room = createRoom(browser);
    const { host, tv, party, templates } = await openParty(room, account);
    const anna = await join(room, party.party_code, "Anna");
    await anna.getByRole("button", { name: /i am ready/i }).click();
    await addRounds(host, templates);
    await host.getByRole("button", { name: /start captioning/i }).click();
    await submit(anna, "All on my own");
    await vote(anna);
    await revealAll(host);
    await host.getByRole("button", { name: "Show results" }).click();
    await expect(tv.getByRole("heading", { name: "Results" })).toBeVisible();
    await expectFitsScreen(tv);
    expect(room.errors).toEqual([]);
});

test("identical captions, a latecomer and everyone leaving do not stall a round", async ({ browser }) => {
    const account = await createHost({ contentAdmin: true });
    const room = createRoom(browser);
    const { host, tv, party, templates } = await openParty(room, account);
    const anna = await join(room, party.party_code, "Anna");
    const ben = await join(room, party.party_code, "Ben");
    for (const phone of [anna, ben]) await phone.getByRole("button", { name: /i am ready/i }).click();
    await addRounds(host, templates);
    await host.getByRole("button", { name: /start captioning/i }).click();
    await expect(anna.getByLabel("Caption")).toBeVisible();

    const late = await room.open("late", "phone");
    await visit(late, `/join/${party.party_code}`);
    await late.getByLabel("Nickname").fill("Late");
    await late.getByRole("button", { name: /join lobby/i }).click();
    await expect(late.getByText("This Party is not accepting new Players.")).toBeVisible();

    await submit(anna, "Same words");
    await submit(ben, "Same words");
    await expect(tv.locator(".display-candidate")).toHaveCount(2, { timeout: 30_000 });

    for (const name of ["Anna", "Ben"]) {
        await host.getByRole("button", { name: new RegExp(`remove ${name}`, "i") }).click();
        await host.locator(".dialog-actions .broadcast-action").click();
        await expect(host.getByRole("button", { name: new RegExp(`remove ${name}`, "i") })).toHaveCount(0);
    }
    // Nobody is left to vote: the Host can still reveal and finish the round.
    await revealAll(host);
    await host.getByRole("button", { name: "Show results" }).click();
    await expect(tv.getByRole("heading", { name: "Results" })).toBeVisible();
    expect(room.errors).toEqual([]);
});
