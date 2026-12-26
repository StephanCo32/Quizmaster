import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { expect, type Page } from "@playwright/test";
import { visit, type createHost, type createRoom } from "./support";

type Room = ReturnType<typeof createRoom>;
type Host = Awaited<ReturnType<typeof createHost>>;

export const PLAYERS = ["Anna", "Ben", "Carla", "David", "Emre", "Frieda", "Gustav", "Hanna"];

export const captionBy = (name: string) => `A caption by ${name} that is long enough to wrap`;

// Turns come one after another; whoever sees "Du bist dran!" votes. The letters are shuffled, so the
// choice is made by caption: everybody likes Anna's, and Anna likes Ben's.
export async function voteOnce(
    tv: Page,
    phones: Page[],
    submit = (phone: Page) => phone.getByRole("button", { name: /antwort [A-Z] abschicken/i }).click(),
) {
    let voter = -1;
    await expect
        .poll(async () => {
            for (const [index, phone] of phones.entries())
                if (await phone.getByRole("heading", { name: "Du bist dran!" }).isVisible()) voter = index;
            return voter;
        })
        .toBeGreaterThanOrEqual(0);
    const choice = captionBy(PLAYERS[voter] === "Anna" ? "Ben" : "Anna");
    const letter = await tv.locator(".display-candidate", { hasText: choice }).locator("span").first().innerText();
    const phone = phones[voter];
    // The letter only: "deine" next to a Player's own letter has letters of its own.
    await phone.locator(".vote-letter strong", { hasText: new RegExp(`^${letter}$`) }).click();
    await submit(phone);
    await expect(phone.getByRole("heading", { name: "Du bist dran!" })).toBeHidden();
}

export async function revealAll(host: Page) {
    await expect(host.locator(".reveal-card").first()).toBeVisible();
    const hidden = host.locator(".reveal-card:not([disabled])");
    while (await hidden.count()) {
        const before = await hidden.count();
        await hidden.first().click();
        await expect(hidden).toHaveCount(before - 1);
    }
}

// A Party with two fresh templates in its catalog, the Host page and the TV.
export async function openParty(room: Room, account: Host) {
    const host = await room.open("host", "desk", account.cookie);

    // Two templates, made the way the content desk does it: upload a photo, then save.
    // A picture from the app itself: taking a screenshot of an empty page fails now and then in CI.
    const photo = await readFile("public/icon-512.png");
    // The catalog is shared by everyone, so earlier runs must not get in the way.
    const run = randomUUID().slice(0, 8);
    const templates = [`Sunset ${run}`, `Harbour ${run}`];
    for (const name of templates) {
        const uploaded = await host.request.post("/api/admin/pictures", {
            multipart: { file: { name: "photo.png", mimeType: "image/png", buffer: photo } },
        });
        expect(uploaded.status()).toBe(201);
        const { pictureUrl } = await uploaded.json();
        const created = await host.request.post("/api/admin/templates", {
            data: { commandId: randomUUID(), name, pictureUrl, officialCaption: `Official ${name}` },
        });
        expect(created.status()).toBe(201);
    }

    const newParty = await host.request.post("/api/host/parties", {
        data: { commandId: randomUUID(), expectedRevision: 0 },
    });
    expect(newParty.status()).toBe(201);
    const party: { party_id: string; party_code: string } = await newParty.json();
    await visit(host, `/host/parties/${party.party_id}`);
    await host.getByRole("button", { name: "Quizmaster wählen" }).click();
    await expect(host.getByRole("button", { name: "Spiel wechseln" })).toBeVisible();

    const tv = await room.open("tv", "tv", account.cookie);
    expect(
        (
            await tv.request.post("/api/display/session", {
                data: { partyId: party.party_id, commandId: randomUUID() },
            })
        ).ok(),
    ).toBe(true);
    await visit(tv, `/display/${party.party_code}`);
    await expect(tv.getByRole("heading", { name: "Macht mit" })).toBeVisible();

    return { host, tv, party, templates };
}

export async function join(
    room: Room,
    code: string,
    name: string,
    prepare: (phone: Page) => Promise<unknown> = async () => undefined,
) {
    const phone = await room.open(name, "phone");
    await prepare(phone);
    await visit(phone, `/join/${code}`);
    await phone.getByLabel("Dein Name").fill(name);
    await phone.getByRole("button", { name: /beitreten/i }).click();
    await phone.waitForURL(/\/play\//);
    await phone.waitForLoadState("networkidle");
    return phone;
}

export async function addRounds(host: Page, templates: string[]) {
    for (const [index, name] of templates.entries()) {
        await host.getByRole("button", { name: `${name} hinzufügen` }).click();
        await expect(host.getByRole("button", { name: "Runde bearbeiten" })).toHaveCount(index + 1);
    }
}
