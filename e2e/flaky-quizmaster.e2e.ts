import { expect, test } from "@playwright/test";
import { addRounds, join, openParty } from "./quizmaster-steps";
import { closeRooms, createHost, createRoom, outage } from "./support";

test.afterEach(closeRooms);

test("a phone catches up after a gap, and the Host page recovers from a lost read", async ({ browser }) => {
    const account = await createHost({ contentAdmin: true });
    const room = createRoom(browser);
    const { host, party, templates } = await openParty(room, account);
    let phone!: Awaited<ReturnType<typeof outage>>;
    const anna = await join(room, party.party_code, "Anna", async (page) => {
        phone = await outage(page);
    });
    await addRounds(host, templates);

    // The next read of the Host page is lost; nobody reloads anything.
    let lost = 0;
    await host.route("**/snapshot", (route) => (lost++ === 0 ? route.abort() : route.continue()));
    await anna.getByRole("button", { name: /ich bin bereit/i }).click();
    await expect.poll(() => lost).toBeGreaterThan(1);
    await expect(host.getByRole("button", { name: /schreiben starten/i })).toBeEnabled();

    // The phone is gone while the round starts.
    await phone.down();
    await host.getByRole("button", { name: /schreiben starten/i }).click();
    await expect(host.getByRole("button", { name: "Zeit anhalten" })).toBeVisible();
    await phone.up();
    await expect(anna.getByRole("heading", { name: "Schreib eine Bildunterschrift" })).toBeVisible();
    await expect(anna.getByRole("button", { name: /abschicken|ändern/i })).toBeEnabled();
});
