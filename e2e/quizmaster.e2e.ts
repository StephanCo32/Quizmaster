import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { createHost, createRoom, expectFitsScreen, visit } from "./support";

const PLAYERS = ["Anna", "Ben", "Carla", "David", "Emre", "Frieda", "Gustav", "Hanna"];

const captionBy = (name: string) => `A caption by ${name} that is long enough to wrap`;

// Turns come one after another; whoever sees "Your turn!" votes. The letters are shuffled, so the
// choice is made by caption: everybody likes Anna's, and Anna likes Ben's.
async function voteOnce(tv: Page, phones: Page[]) {
    let voter = -1;
    await expect.poll(async () => {
        for (const [index, phone] of phones.entries()) if (await phone.getByRole("heading", { name: "Your turn!" }).isVisible()) voter = index;
        return voter;
    }).toBeGreaterThanOrEqual(0);
    const choice = captionBy(PLAYERS[voter] === "Anna" ? "Ben" : "Anna");
    const letter = await tv.locator(".display-candidate", { hasText: choice }).locator("span").first().innerText();
    const phone = phones[voter];
    await phone.locator(".vote-letter", { hasText: letter }).click();
    await phone.getByRole("button", { name: /submit answer/i }).click();
    await expect(phone.getByRole("heading", { name: "Your turn!" })).toBeHidden();
}

async function revealAll(host: Page) {
    await expect(host.locator(".reveal-card").first()).toBeVisible();
    const hidden = host.locator(".reveal-card:not([disabled])");
    while (await hidden.count()) {
        const before = await hidden.count();
        await hidden.first().click();
        await expect(hidden).toHaveCount(before - 1);
    }
}

test("eight Players play a whole Quizmaster evening", async ({ browser }) => {
    const account = await createHost({ contentAdmin: true });
    const room = createRoom(browser);

    const host = await room.open("host", "desk", account.cookie);

    // Two templates, made the way the content desk does it: upload a photo, then save.
    const photo = await host.screenshot();
    // The catalog is shared by everyone, so earlier runs must not get in the way.
    const run = randomUUID().slice(0, 8);
    const templates = [`Sunset ${run}`, `Harbour ${run}`];
    for (const name of templates) {
        const uploaded = await host.request.post("/api/admin/pictures", { multipart: { file: { name: "photo.png", mimeType: "image/png", buffer: photo } } });
        expect(uploaded.status()).toBe(201);
        const { pictureUrl } = await uploaded.json();
        const created = await host.request.post("/api/admin/templates", { data: { commandId: randomUUID(), name, pictureUrl, officialCaption: `Official ${name}` } });
        expect(created.status()).toBe(201);
    }

    const newParty = await host.request.post("/api/host/parties", { data: { commandId: randomUUID(), expectedRevision: 0 } });
    expect(newParty.status()).toBe(201);
    const party: { party_id: string; party_code: string } = await newParty.json();
    await visit(host, `/host/parties/${party.party_id}`);

    const tv = await room.open("tv", "tv", account.cookie);
    expect((await tv.request.post("/api/display/session", { data: { partyId: party.party_id, commandId: randomUUID() } })).ok()).toBe(true);
    await visit(tv, `/display/${party.party_code}`);
    await expect(tv.getByRole("heading", { name: "Join the party" })).toBeVisible();

    const phones: Page[] = [];
    for (const name of PLAYERS) {
        const phone = await room.open(name, "phone");
        await visit(phone, `/join/${party.party_code}`);
        await phone.getByLabel("Nickname").fill(name);
        await phone.getByRole("button", { name: /join lobby/i }).click();
        await phone.waitForURL(/\/play\//);
        await phone.waitForLoadState("networkidle");
        phones.push(phone);
    }
    await expect(tv.getByText("8 Players")).toBeVisible();

    // Everyone at once, as in a real room.
    await Promise.all(phones.map((phone) => phone.getByRole("button", { name: /i am ready/i }).click()));
    await expect(tv.getByText("8 ready")).toBeVisible();
    await expectFitsScreen(tv);

    for (const [index, name] of templates.entries()) {
        await host.getByRole("button", { name: `Add ${name}` }).click();
        await expect(host.getByRole("button", { name: "Edit round settings" })).toHaveCount(index + 1);
    }
    await host.getByRole("button", { name: /start captioning/i }).click();

    // Round one: everyone writes, everyone votes.
    for (const phone of phones) await expect(phone.getByLabel("Caption")).toBeVisible();
    await Promise.all(phones.map(async (phone, index) => {
        await phone.getByLabel("Caption").fill(captionBy(PLAYERS[index]));
        await phone.getByRole("button", { name: /submit caption/i }).click();
        await expect(phone.getByText("Saved ✓")).toBeVisible();
    }));
    // With the last caption in, the countdown shortens and voting opens by itself.
    await expect(host.getByRole("button", { name: "Force-skip turn" })).toBeVisible({ timeout: 30_000 });
    await expect(tv.locator(".display-candidate")).toHaveCount(9);
    await expectFitsScreen(tv);
    for (let turn = 0; turn < PLAYERS.length; turn++) await voteOnce(tv, phones);

    // Points stay secret on the phones until the Host has revealed everything.
    await expect(host.locator(".reveal-card").first()).toBeVisible();
    await expect(phones[0].getByRole("heading", { name: "Look at the screen" })).toBeVisible();
    await expect(phones[0].locator("main")).not.toContainText(/\d+ points?/);
    await revealAll(host);
    await expectFitsScreen(tv);
    await host.getByRole("button", { name: "Show results" }).click();
    await expect(tv.getByRole("heading", { name: "Results" })).toBeVisible();
    await expectFitsScreen(tv);
    await host.getByRole("button", { name: "Next round" }).click();

    // Round two: nobody writes or votes, the Host pushes it through.
    await host.getByRole("button", { name: "Close Captioning" }).click();
    const confirm = host.locator(".dialog-actions .broadcast-action");
    const skip = host.getByRole("button", { name: "Force-skip turn" });
    await expect(confirm.or(skip).first()).toBeVisible();
    if (await confirm.isVisible()) await confirm.click();
    await expect(skip).toBeVisible();
    const showResults = host.getByRole("button", { name: "Show results" });
    await expect.poll(async () => {
        if (await skip.isVisible()) await skip.click({ timeout: 2000 }).catch(() => undefined);
        return host.locator(".reveal-card").count();
    }, { timeout: 60_000 }).toBeGreaterThan(0);
    await revealAll(host);
    await showResults.click();
    await host.getByRole("button", { name: "Close round" }).click();

    await host.getByRole("button", { name: /finish game session/i }).click();
    await expect(tv.getByText("Session complete")).toBeVisible();
    await expect(tv.getByRole("heading", { name: "Anna wins!" })).toBeVisible();
    await expect(tv.locator(".display-best li").first()).toContainText(captionBy("Anna"));
    await expectFitsScreen(tv);

    // The same phones carry on in the next game.
    await host.getByRole("button", { name: /start next game session/i }).click();
    for (const phone of phones) await expect(phone.getByRole("button", { name: /i am ready/i })).toBeVisible();
    await visit(phones[0], `/join/${party.party_code}`);
    await expect(phones[0]).toHaveURL(/\/play\//);

    expect(room.errors).toEqual([]);
});
