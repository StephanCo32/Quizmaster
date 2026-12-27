import { expect, test } from "@playwright/test";
import { join, openParty } from "./quizmaster-steps";
import { closeRooms, createHost, createRoom, visit } from "./support";

test.afterEach(closeRooms);

test("a removed Player is told so and can be let back in", async ({ browser }) => {
    const account = await createHost({ contentAdmin: true });
    const room = createRoom(browser);
    const { host, party } = await openParty(room, account);
    const anna = await join(room, party.party_code, "Anna");

    await host.getByRole("button", { name: "Anna entfernen" }).click();
    await host.locator(".dialog-actions .broadcast-action").click();
    await expect(anna.getByRole("heading", { name: "Du bist nicht mehr in der Lobby" })).toBeVisible();

    const playUrl = anna.url();

    // The open game page comes back by itself.
    const second = await join(room, party.party_code, "Ben");
    await host.getByRole("button", { name: "Ben entfernen" }).click();
    await host.locator(".dialog-actions .broadcast-action").click();
    await expect(second.getByRole("heading", { name: "Du bist nicht mehr in der Lobby" })).toBeVisible();
    await host.getByRole("button", { name: "Ben wieder reinlassen" }).click();
    await expect(second.getByRole("heading", { name: "Mach dich bereit" })).toBeVisible();

    await host.getByRole("button", { name: "Anna wieder reinlassen" }).click();
    // Only once the server has stored it: a page opened before that does not come back.
    await expect(host.getByRole("button", { name: "Anna entfernen" })).toBeVisible();
    await visit(anna, playUrl);
    await expect(anna.getByRole("heading", { name: "Mach dich bereit" })).toBeVisible();

    // A mistyped code leads back to the code entry, not into a dead end.
    await visit(anna, "/join/ZZZZZZ");
    await anna.getByRole("link", { name: "Lobby-Code eingeben" }).click();
    await expect(anna.getByRole("button", { name: /beitreten/i })).toBeVisible();
});
