import { expect, test } from "@playwright/test";
import { join, openParty } from "./quizmaster-steps";
import { closeRooms, createHost, createRoom, visit } from "./support";

test.afterEach(closeRooms);

test("a removed Player is told so and can be let back in", async ({ browser }) => {
    const account = await createHost({ contentAdmin: true });
    const room = createRoom(browser);
    const { host, party } = await openParty(room, account);
    const anna = await join(room, party.party_code, "Anna");

    await host.getByRole("button", { name: "Remove Anna" }).click();
    await host.locator(".dialog-actions .broadcast-action").click();
    await expect(anna.getByRole("heading", { name: "You are out of this Party" })).toBeVisible();

    const playUrl = anna.url();

    // The open game page comes back by itself.
    const second = await join(room, party.party_code, "Ben");
    await host.getByRole("button", { name: "Remove Ben" }).click();
    await host.locator(".dialog-actions .broadcast-action").click();
    await expect(second.getByRole("heading", { name: "You are out of this Party" })).toBeVisible();
    await host.getByRole("button", { name: "Let Ben back in" }).click();
    await expect(second.getByRole("heading", { name: "Ready up" })).toBeVisible();

    await host.getByRole("button", { name: "Let Anna back in" }).click();
    await visit(anna, playUrl);
    await expect(anna.getByRole("heading", { name: "Ready up" })).toBeVisible();
    await expect(host.getByRole("button", { name: "Remove Anna" })).toBeVisible();

    // A mistyped code leads back to the code entry, not into a dead end.
    await visit(anna, "/join/ZZZZZZ");
    await anna.getByRole("link", { name: "Enter a Party code" }).click();
    await expect(anna.getByRole("button", { name: /join lobby/i })).toBeVisible();
});
