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
    await expect(tv.getByText("8 Spieler")).toBeVisible();

    // Everyone at once, as in a real room.
    await Promise.all(phones.map((phone) => phone.getByRole("button", { name: /ich bin bereit/i }).click()));
    await expect(tv.getByText("8 bereit")).toBeVisible();
    await expectFitsScreen(tv);

    await addRounds(host, templates);
    await host.getByRole("button", { name: /schreiben starten/i }).click();

    // Round one: everyone writes, everyone votes.
    for (const phone of phones) await expect(phone.getByLabel("Bildunterschrift")).toBeVisible();
    await Promise.all(
        phones.map(async (phone, index) => {
            await phone.getByLabel("Bildunterschrift").fill(captionBy(PLAYERS[index]));
            await phone.getByRole("button", { name: /abschicken|ändern/i }).click();
            await expect(phone.getByText("Gespeichert ✓")).toBeVisible();
        }),
    );
    // With the last caption in, the countdown shortens and voting opens by itself.
    await expect(host.getByRole("button", { name: "Zug überspringen" })).toBeVisible({ timeout: 30_000 });
    await expect(tv.locator(".display-candidate")).toHaveCount(9);
    await expectFitsScreen(tv);
    for (let turn = 0; turn < PLAYERS.length; turn++) await voteOnce(tv, phones);

    // Points stay secret on the phones until the Host has revealed everything.
    await expect(host.locator(".reveal-card").first()).toBeVisible();
    await expect(phones[0].getByRole("heading", { name: "Schau auf den Fernseher" })).toBeVisible();
    await expect(phones[0].locator("main")).not.toContainText(/\d+ Punkte?/);
    await revealAll(host);
    await expectFitsScreen(tv);
    // On the Host's laptop the next button needs no scrolling.
    await host.setViewportSize({ width: 1366, height: 768 });
    await host.evaluate(() => window.scrollTo(0, 0));
    await expect(host.getByRole("button", { name: "Ergebnis zeigen" })).toBeInViewport({ ratio: 1 });
    await host.screenshot({ path: "test-results/laptop-reveal.png" });
    await host.getByRole("button", { name: "Ergebnis zeigen" }).click();
    await expect(tv.getByRole("heading", { name: "Ergebnis" })).toBeVisible();
    await expectFitsScreen(tv);
    await host.getByRole("button", { name: "Nächste Runde" }).click();

    // Round two: hardly anyone writes and nobody votes, the Host pushes it through.
    await phones[0].getByLabel("Bildunterschrift").fill("The only one");
    await phones[0].getByRole("button", { name: /abschicken|ändern/i }).click();
    await expect(phones[0].getByText("Gespeichert ✓")).toBeVisible();
    await host.getByRole("button", { name: "Schreiben beenden" }).click();
    const confirm = host.locator(".dialog-actions .broadcast-action");
    const skip = host.getByRole("button", { name: "Zug überspringen" });
    await expect(confirm.or(skip).first()).toBeVisible();
    if (await confirm.isVisible()) await confirm.click();
    await expect(skip).toBeVisible();
    const showResults = host.getByRole("button", { name: "Ergebnis zeigen" });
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
    await host.getByRole("button", { name: "Runde abschließen" }).click();

    await host.getByRole("button", { name: /spiel beenden/i }).click();
    await expect(tv.getByText("Spiel beendet")).toBeVisible();
    await expect(tv.getByRole("heading", { name: "Anna gewinnt!" })).toBeVisible();
    await expect(tv.locator(".display-best li").first()).toContainText(captionBy("Anna"));
    await expectFitsScreen(tv);

    // The same phones carry on in the next game.
    await host.getByRole("button", { name: /nächstes spiel starten/i }).click();
    for (const phone of phones) await expect(phone.getByRole("button", { name: /ich bin bereit/i })).toBeVisible();
    await visit(phones[0], `/join/${party.party_code}`);
    await expect(phones[0]).toHaveURL(/\/play\//);

    expectWithinBudget("quizmaster", meter.read());

    await visit(host, "/host/abend");
    await expect(host.getByRole("heading", { name: "Anna führt den Abend an" })).toBeVisible();
    await expectNoSidewaysScroll(host);
    expect(room.errors).toEqual([]);
});
