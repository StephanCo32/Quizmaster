import { spawn } from "node:child_process";
import { expect, test } from "@playwright/test";
import { BASE_URL } from "./env";
import { addRounds, openParty } from "./quizmaster-steps";
import { closeRooms, createHost, createRoom, expectFitsScreen, visit } from "./support";

test.afterEach(closeRooms);

test("the test players join a Lobby and play along", async ({ browser }) => {
    const account = await createHost({ contentAdmin: true });
    const room = createRoom(browser);
    const { host, tv, party, templates } = await openParty(room, account);

    let output = "";
    const start = () => {
        const child = spawn("node", ["scripts/test-players.mjs", party.party_code, "8"], {
            env: { ...process.env, APP_URL: BASE_URL },
        });
        child.stdout.on("data", (chunk) => (output += chunk));
        child.stderr.on("data", (chunk) => (output += chunk));
        return child;
    };
    let bots = start();
    try {
        await expect(tv.getByText("8 Spieler")).toBeVisible();

        // Quizmaster: they all write and all vote.
        await addRounds(host, templates.slice(0, 1));
        await host.getByRole("button", { name: /schreiben starten/i }).click();
        await expect(tv.locator(".display-candidate")).toHaveCount(9, { timeout: 60_000 });
        await tv.screenshot({ path: "test-results/test-players-voting.png" });
        await expectFitsScreen(tv);
        await expect(host.locator(".reveal-card").first()).toBeVisible({ timeout: 90_000 });

        // Zeitauktion, in the same Lobby.
        await visit(host, `/host/parties/${party.party_id}`);
        const chosen = await host.request.post(`/api/host/parties/${party.party_id}/game`, {
            data: { kind: "zeit" },
        });
        expect(chosen.ok()).toBe(true);
        await visit(host, (await chosen.json()).url);
        await host.getByRole("button", { name: "Runde 1 starten" }).click();
        await expect(host.getByRole("button", { name: "Runde 2 starten" })).toBeVisible({ timeout: 40_000 });
        await host.screenshot({ path: "test-results/test-players-zeit.png" });
        expect(output).toMatch(/hat [\d.]+ s gehalten/);

        // Heiße Leitung: they call, and one of them gets through.
        await visit(host, `/host/parties/${party.party_id}`);
        const line = await host.request.post(`/api/host/parties/${party.party_id}/game`, {
            data: { kind: "leitung" },
        });
        expect(line.ok()).toBe(true);
        await visit(host, (await line.json()).url);
        await host.getByRole("button", { name: "Thema 1 starten" }).click();
        await expect(host.getByText("In der Leitung:")).toBeVisible({ timeout: 40_000 });
        // Unter dem Hammer: they bid, and the hammer falls.
        await visit(host, `/host/parties/${party.party_id}`);
        const block = await host.request.post(`/api/host/parties/${party.party_id}/game`, {
            data: { kind: "hammer" },
        });
        expect(block.ok()).toBe(true);
        await visit(host, (await block.json()).url);
        await host
            .getByRole("button", { name: /^Aufrufen: / })
            .first()
            .click();
        // Eight of them may outbid each other for a long while, so the Host ends it.
        await expect(host.getByText(/ führt mit /)).toBeVisible({ timeout: 40_000 });
        await host.getByRole("button", { name: "Zuschlag jetzt" }).click();
        await expect(host.getByText(/^Verkauft an /)).toBeVisible();
        await host.screenshot({ path: "test-results/test-players-hammer.png" });
        expect(output).toMatch(/bietet \d+ €/);

        await visit(host, `/host/parties/${party.party_id}`);
        const back = await host.request.post(`/api/host/parties/${party.party_id}/game`, {
            data: { kind: "zeit", resume: true },
        });
        await visit(host, (await back.json()).url);

        // Stopped and started again, they take up their old seats.
        bots.kill();
        output = "";
        bots = start();
        await expect.poll(() => output).toContain("8 Test-Mitspieler sind in Lobby");
        await expect(host.getByRole("row")).toHaveCount(9);
    } finally {
        bots.kill();
        console.log(output);
    }
});
