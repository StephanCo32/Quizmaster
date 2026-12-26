import { expect, test } from "@playwright/test";
import { addRounds, join, openParty } from "./quizmaster-steps";
import { closeRooms, createHost, createRoom } from "./support";

test.afterEach(closeRooms);

test("a round nobody writes for is cancelled, and the next one starts", async ({ browser }) => {
    const account = await createHost({ contentAdmin: true });
    const room = createRoom(browser);
    const { host, tv, party, templates } = await openParty(room, account);
    const anna = await join(room, party.party_code, "Anna");
    await anna.getByRole("button", { name: /ich bin bereit/i }).click();
    await addRounds(host, templates);
    await host.getByRole("button", { name: /schreiben starten/i }).click();
    await expect(anna.getByRole("heading", { name: "Schreib eine Bildunterschrift" })).toBeVisible();
    // Only a TV that watched the round can say that it was cancelled.
    await expect(tv.getByRole("heading", { name: "Schreibt eine Bildunterschrift." })).toBeVisible();

    await host.getByRole("button", { name: "Schreiben beenden" }).click();
    await expect(host.getByText("fällt die Runde aus.")).toBeVisible();
    await host.locator(".dialog-actions .broadcast-action").click();

    await expect(host.getByText("Niemand hat etwas geschickt, die Runde ist ausgefallen.")).toBeVisible();
    await expect(anna.getByRole("heading", { name: "Runde ausgefallen" })).toBeVisible();
    await expect(tv.getByRole("heading", { name: "Niemand hat etwas geschickt." })).toBeVisible();

    await host.getByRole("button", { name: "Nächste Runde starten" }).click();
    await expect(anna.getByRole("heading", { name: "Schreib eine Bildunterschrift" })).toBeVisible();
    await expect(tv.getByRole("heading", { name: "Schreibt eine Bildunterschrift." })).toBeVisible();
    await expect(anna.getByText("die Runde wurde übersprungen")).toHaveCount(0);
    expect(room.errors).toEqual([]);
});
