import { expect, test } from "@playwright/test";
import { appEnvironment, BASE_URL } from "./env";
import { closeRooms, createRoom, expectNoSidewaysScroll, visit } from "./support";

test("a game against the computer is played on one phone", async ({ browser }) => {
    const room = createRoom(browser);
    const phone = await room.open("Anna", "phone");
    await visit(phone, "/");
    await phone.getByRole("link", { name: "Gegen Computer" }).click();
    // A name typed before the page is ready would be lost.
    await phone.waitForURL("**/wall/solo");
    await phone.waitForLoadState("networkidle");
    await phone.getByLabel("Dein Name").fill("Anna");
    await phone.getByRole("button", { name: "14", exact: true }).click();
    // Two placements of each side, then the computer answers every move.
    for (let turn = 0; turn < 2; turn++) {
        // The computer takes its time, twice in a row in the middle of placing.
        await expect(phone.getByText("Du bist dran!")).toBeVisible({ timeout: 15_000 });
        await phone.locator("button.wall-square.target").first().click();
        await phone.getByRole("button", { name: "Figur setzen" }).click();
    }
    await expect(phone.getByText("Du bist dran!")).toBeVisible({ timeout: 15_000 });
    // The computer has thought beside the page, not on it.
    expect(phone.workers()).toHaveLength(1);
    await expectNoSidewaysScroll(phone);
    await phone.screenshot({ path: "test-results/wall-solo.png" });
    await visit(phone, "/wall/solo");
    await phone.screenshot({ path: "test-results/wall-levels.png" });
    expect(room.errors).toEqual([]);
    await closeRooms();
});

test("only a name in the database gets a greeting", async ({ request }) => {
    const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: service } = appEnvironment();
    const headers = { apikey: service, authorization: `Bearer ${service}` };
    const name = `gruss-${Date.now()}`;
    const content = { title: "Hallo", kicker: "Für dich" };
    const photo = { data: "data:image/png;base64,iVBORw0KGgo=" };
    expect((await request.post(`${url}/rest/v1/greetings`, { headers, data: { name, content } })).ok()).toBe(true);
    expect((await request.post(`${url}/rest/v1/greeting_photos`, { headers, data: photo })).ok()).toBe(true);
    const ask = (typed: string) =>
        request.post(`${BASE_URL}/api/wall/greeting`, { data: { name: typed, shown: 0, day: "2027-01-02" } });
    try {
        const found = await ask(` ${name.toUpperCase()} `);
        expect(await found.json()).toMatchObject({ title: "Hallo", design: "card", special: false });
        expect((await ask("Anna")).status()).toBe(204);
    } finally {
        await request.delete(`${url}/rest/v1/greetings?name=eq.${name}`, { headers });
        await request.delete(`${url}/rest/v1/greeting_photos?data=eq.${encodeURIComponent(photo.data)}`, { headers });
    }
});
