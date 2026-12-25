import { expect, test } from "@playwright/test";
import { addRounds, join, openParty } from "./quizmaster-steps";
import { closeRooms, createHost, createRoom } from "./support";

test.afterEach(closeRooms);

test("a typed caption counts when the time runs out", async ({ browser }) => {
    const account = await createHost({ contentAdmin: true });
    const room = createRoom(browser);
    const { host, party, templates } = await openParty(room, account);
    const anna = await join(room, party.party_code, "Anna");
    const ben = await join(room, party.party_code, "Ben");
    for (const phone of [anna, ben]) await phone.getByRole("button", { name: /i am ready/i }).click();
    await addRounds(host, templates);
    // A short round, so that the test can wait for its end.
    await host.getByRole("button", { name: "Edit round settings" }).first().click();
    await host.getByLabel("Captioning seconds").fill("15");
    await host.getByLabel("Captioning seconds").press("Enter");
    await expect(host.getByLabel("Captioning seconds")).toHaveCount(0);
    await host.getByRole("button", { name: /start captioning/i }).click();

    await anna.getByLabel("Caption").fill("Typed but never sent");
    await ben.getByLabel("Caption").fill("Sent the normal way");
    await ben.getByRole("button", { name: /submit caption/i }).click();
    await expect(ben.getByText("Saved ✓")).toBeVisible();

    await expect(anna.getByText("Saved ✓")).toBeVisible({ timeout: 20_000 });

    await expect(host.getByRole("button", { name: "Force-skip turn" })).toBeVisible({ timeout: 30_000 });
    await expect(anna.getByRole("heading", { name: /your turn!|waiting for your turn/i })).toBeVisible();
    await expect(ben.getByRole("heading", { name: /your turn!|waiting for your turn/i })).toBeVisible();
    // Whoever waits can pick a letter already and only has to send it when the turn comes.
    await expect(host.getByRole("button", { name: "Force-skip turn" })).toBeVisible();
    await expect
        .poll(
            async () =>
                (await anna.getByRole("heading", { name: "Your turn!" }).isVisible()) ||
                (await ben.getByRole("heading", { name: "Your turn!" }).isVisible()),
        )
        .toBe(true);
    const annaFirst = await anna.getByRole("heading", { name: "Your turn!" }).isVisible();
    const [first, second] = annaFirst ? [anna, ben] : [ben, anna];
    await second.locator(".vote-letter").first().click();
    await expect(second.getByText("Picked. Send it when your turn comes.")).toBeVisible();
    await first.locator(".vote-letter").first().click();
    await first.getByRole("button", { name: /submit answer/i }).click();
    await second.getByRole("button", { name: /submit answer [A-Z]/i }).click();
    await expect(host.getByRole("button", { name: "Show results" })).toBeVisible();
    expect(room.errors).toEqual([]);
});
