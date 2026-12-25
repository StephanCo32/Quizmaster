import { expect, test, type Page } from "@playwright/test";
import { addRounds, captionBy, join, openParty, PLAYERS, revealAll, voteOnce } from "./quizmaster-steps";
import { closeRooms, createHost, createRoom, expectFitsScreen, expectNoSidewaysScroll, visit } from "./support";
import { createMeter, expectWithinBudget } from "./usage";

test.afterEach(closeRooms);

test("eight Players play a whole Quizmaster evening", async ({ browser }) => {
    const account = await createHost({ contentAdmin: true });
    const meter = createMeter();
    const room = createRoom(browser, meter);

    const { host, tv, party, templates } = await openParty(room, account);

    const phones: Page[] = [];
    for (const name of PLAYERS) phones.push(await join(room, party.party_code, name));
    await expect(tv.getByText("8 Players")).toBeVisible();

    // Everyone at once, as in a real room.
    await Promise.all(phones.map((phone) => phone.getByRole("button", { name: /i am ready/i }).click()));
    await expect(tv.getByText("8 ready")).toBeVisible();
    await expectFitsScreen(tv);

    await addRounds(host, templates);
    await host.getByRole("button", { name: /start captioning/i }).click();

    // Round one: everyone writes, everyone votes.
    for (const phone of phones) await expect(phone.getByLabel("Caption")).toBeVisible();
    await Promise.all(
        phones.map(async (phone, index) => {
            await phone.getByLabel("Caption").fill(captionBy(PLAYERS[index]));
            await phone.getByRole("button", { name: /submit caption/i }).click();
            await expect(phone.getByText("Saved ✓")).toBeVisible();
        }),
    );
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
    // On the Host's laptop the next button needs no scrolling.
    await host.setViewportSize({ width: 1366, height: 768 });
    await host.evaluate(() => window.scrollTo(0, 0));
    await expect(host.getByRole("button", { name: "Show results" })).toBeInViewport({ ratio: 1 });
    await host.screenshot({ path: "test-results/laptop-reveal.png" });
    await host.getByRole("button", { name: "Show results" }).click();
    await expect(tv.getByRole("heading", { name: "Results" })).toBeVisible();
    await expectFitsScreen(tv);
    await host.getByRole("button", { name: "Next round" }).click();

    // Round two: hardly anyone writes and nobody votes, the Host pushes it through.
    await phones[0].getByLabel("Caption").fill("The only one");
    await phones[0].getByRole("button", { name: /submit caption/i }).click();
    await expect(phones[0].getByText("Saved ✓")).toBeVisible();
    await host.getByRole("button", { name: "Close Captioning" }).click();
    const confirm = host.locator(".dialog-actions .broadcast-action");
    const skip = host.getByRole("button", { name: "Force-skip turn" });
    await expect(confirm.or(skip).first()).toBeVisible();
    if (await confirm.isVisible()) await confirm.click();
    await expect(skip).toBeVisible();
    const showResults = host.getByRole("button", { name: "Show results" });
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

    expectWithinBudget("quizmaster", meter.read());

    await visit(host, "/host/abend");
    await expect(host.getByRole("heading", { name: "Anna führt den Abend an" })).toBeVisible();
    await expectNoSidewaysScroll(host);
    expect(room.errors).toEqual([]);
});
