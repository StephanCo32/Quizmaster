import { expect, test } from "@playwright/test";
import { addRounds, join, openParty } from "./quizmaster-steps";
import { closeRooms, createHost, createRoom } from "./support";

test.afterEach(closeRooms);

test("a round nobody writes for is cancelled, and the next one starts", async ({ browser }) => {
    const account = await createHost({ contentAdmin: true });
    const room = createRoom(browser);
    const { host, tv, party, templates } = await openParty(room, account);
    const anna = await join(room, party.party_code, "Anna");
    await anna.getByRole("button", { name: /i am ready/i }).click();
    await addRounds(host, templates);
    await host.getByRole("button", { name: /start captioning/i }).click();
    await expect(anna.getByRole("heading", { name: "Write a caption" })).toBeVisible();

    await host.getByRole("button", { name: "Close Captioning" }).click();
    await expect(host.getByText("Closing now cancels this round.")).toBeVisible();
    await host.locator(".dialog-actions .broadcast-action").click();

    await expect(host.getByText("Nobody sent a caption, so the round was cancelled.")).toBeVisible();
    await expect(anna.getByRole("heading", { name: "Round cancelled" })).toBeVisible();
    await expect(tv.getByRole("heading", { name: "Nobody sent a caption." })).toBeVisible();

    await host.getByRole("button", { name: "Start next round" }).click();
    await expect(anna.getByRole("heading", { name: "Write a caption" })).toBeVisible();
    await expect(tv.getByRole("heading", { name: "Write a caption." })).toBeVisible();
    await expect(anna.getByText("this round was skipped")).toHaveCount(0);
    expect(room.errors).toEqual([]);
});
