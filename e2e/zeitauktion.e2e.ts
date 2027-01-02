import { expect, test, type Page } from "@playwright/test";
import { closeRooms, createHost, createRoom, expectFitsScreen, expectNoSidewaysScroll, outage, visit } from "./support";

test.afterEach(closeRooms);

const NAMES = ["Anna", "Ben", "Carla", "David", "Emre", "Frieda", "Gustav", "Hannelore"];
const buzzer = (phone: Page) => phone.getByRole("button", { name: "Buzzer" });

async function hold(phone: Page) {
    await expect(buzzer(phone)).toBeEnabled();
    await buzzer(phone).hover();
    await phone.mouse.down();
}

test("eight Players play a Zeitauktion", async ({ browser }) => {
    const account = await createHost();
    const room = createRoom(browser);
    const host = await room.open("host", "desk", account.cookie);
    await host.setViewportSize({ width: 1366, height: 768 });
    await visit(host, "/host/zeit");
    await host.getByLabel("Runden").fill("2");
    await host.getByRole("button", { name: "Spiel anlegen" }).click();
    await host.waitForURL(/\/host\/zeit\/[0-9a-f-]{36}/);
    const gameId = host.url().split("/").pop()!;

    const tv = await room.open("tv", "tv");
    await visit(tv, `/display/zeit/${gameId}`);
    const phones: Page[] = [];
    for (const name of NAMES) {
        const phone = await room.open(name, "phone");
        await visit(phone, `/zeit/${gameId}`);
        await phone.getByLabel("Dein Name").fill(name);
        await phone.getByRole("button", { name: "Mitspielen" }).click();
        await expect(buzzer(phone)).toBeVisible();
        phones.push(phone);
    }
    await expect(tv.getByText("Hannelore")).toBeVisible();
    await expectFitsScreen(tv);
    await expect(host.getByRole("row")).toHaveCount(9);
    await host.screenshot({ path: "test-results/zeit-host-lobby.png" });
    await tv.screenshot({ path: "test-results/zeit-tv-lobby.png" });

    // Round 1: everyone holds, they let go one after the other, the last one wins.
    await host.getByRole("button", { name: "Runde 1 starten" }).click();
    await Promise.all(phones.map(hold));
    await expect(host.getByText("8 halten den Buzzer")).toBeVisible();
    await host.screenshot({ path: "test-results/zeit-host-running.png" });
    await expect(tv.getByRole("timer")).toHaveText(/0:0\d,\d/, { timeout: 10_000 });
    await phones[0].screenshot({ path: "test-results/zeit-phone.png" });
    for (const phone of phones) {
        await phone.mouse.up();
        await phone.waitForTimeout(250);
    }
    await expect(phones[7].getByRole("status")).toContainText("Runde gewonnen");
    await expect(phones[0].getByRole("status")).toHaveText("Runde vorbei");
    // Nobody sees a time of their own.
    for (const phone of phones) await expect(phone.locator("main")).not.toContainText(/\d:\d\d/);
    await expect(tv.getByText("Hannelore")).toBeVisible();
    await expectFitsScreen(tv);
    await expect(host.getByRole("button", { name: "Runde 2 starten" })).toBeInViewport();
    await host.screenshot({ path: "test-results/zeit-host-result.png" });

    // A round nobody presses in does not count.
    await host.getByRole("button", { name: "Runde 2 starten" }).click();
    await expect(tv.getByText("Niemand hat gedrückt")).toBeVisible({ timeout: 15_000 });

    // Round 2 again; a reload in the middle counts as letting go.
    await host.getByRole("button", { name: "Runde 2 starten" }).click();
    await Promise.all([hold(phones[0]), hold(phones[1])]);
    await expect(tv.getByRole("timer")).toHaveText(/0:0\d,\d/, { timeout: 10_000 });
    await phones[1].reload({ waitUntil: "networkidle" });
    await expect(host.getByText("1 halten den Buzzer")).toBeVisible();
    await phones[0].mouse.up();

    await expect(tv.getByText("Gewonnen hat", { exact: false }).or(tv.getByText("Gleichstand"))).toBeVisible();
    await expectFitsScreen(tv);
    await tv.screenshot({ path: "test-results/zeit-tv-end.png" });

    // The Host takes it back and corrects by hand.
    await host.getByRole("button", { name: "Runde zurücknehmen" }).click();
    await host.getByRole("button", { name: "Zurücknehmen", exact: true }).click();
    await expect(host.getByRole("button", { name: "Runde 2 starten" })).toBeVisible();
    await host.getByRole("button", { name: "Ändern: Anna" }).click();
    await host.getByLabel("Restzeit in Sekunden").fill("42");
    await host.getByRole("button", { name: "Speichern" }).click();
    await expect(host.getByRole("row").filter({ hasText: "Anna" })).toContainText("0:42,0");

    await expectNoSidewaysScroll(host, ...phones);
    await host.setViewportSize({ width: 390, height: 844 });
    await expectNoSidewaysScroll(host);
    expect(room.errors).toEqual([]);
});

test("a Zeitauktion survives a lost network, a cancelled round and a double click", async ({ browser }) => {
    const account = await createHost();
    const room = createRoom(browser);
    const host = await room.open("host", "desk", account.cookie);
    await visit(host, "/host/zeit");
    await host.getByRole("button", { name: "Spiel anlegen" }).click();
    await host.waitForURL(/\/host\/zeit\/[0-9a-f-]{36}/);
    const gameId = host.url().split("/").pop()!;

    const anna = await room.open("Anna", "phone");
    const network = await outage(anna);
    const ben = await room.open("Ben", "phone");
    for (const [phone, name] of [
        [anna, "Anna"],
        [ben, "Ben"],
    ] as const) {
        await visit(phone, `/zeit/${gameId}`);
        await phone.getByLabel("Dein Name").fill(name);
        await phone.getByRole("button", { name: "Mitspielen" }).click();
        await expect(buzzer(phone)).toBeVisible();
    }
    const row = (name: string) => host.getByRole("row").filter({ hasText: name });

    // A cancelled round lets go of the phone and costs nothing.
    await host.getByRole("button", { name: "Runde 1 starten" }).dblclick();
    await hold(anna);
    await expect(row("Anna")).toContainText("hält");
    await host.getByRole("button", { name: "Runde abbrechen" }).click();
    await expect(anna.getByRole("status")).toHaveText("Warte auf den Start");
    await anna.mouse.up();
    await expect(row("Anna")).toContainText("10:00,0");

    // Anna lets go without network; the time measured by the phone still arrives.
    await host.getByRole("button", { name: "Runde 1 starten" }).click();
    await Promise.all([hold(anna), hold(ben)]);
    await expect(anna.getByRole("status")).toHaveText("Du hältst", { timeout: 10_000 });
    await anna.waitForTimeout(1000);
    await network.down();
    await anna.mouse.up();
    await anna.waitForTimeout(3000);
    await network.up();
    await expect(row("Anna")).toContainText("losgelassen", { timeout: 20_000 });
    await ben.waitForTimeout(500);
    await ben.mouse.up();
    await expect(ben.getByRole("status")).toContainText("Runde gewonnen");
    await expect(anna.getByRole("status")).toHaveText("Runde vorbei", { timeout: 20_000 });
    await expect(row("Anna")).toContainText(/9:5[89],\d/);
    // The failed requests of the outage are expected, crashes are not.
    expect(room.errors).toEqual([]);
});

// A round let go within the first moments ends by time alone. Whoever notices that has to save it, or
// the others never hear of it: here the Host's read lands just after the round is over.
test("a Zeitauktion round ends on the TV although only the Host's read noticed it", async ({ browser }) => {
    const account = await createHost();
    const room = createRoom(browser);
    const host = await room.open("host", "desk", account.cookie);
    await visit(host, "/host/zeit");
    await host.getByRole("button", { name: "Spiel anlegen" }).click();
    await host.waitForURL(/\/host\/zeit\/[0-9a-f-]{36}/);
    const gameId = host.url().split("/").pop()!;
    const tv = await room.open("tv", "tv");
    await visit(tv, `/display/zeit/${gameId}`);
    const phone = await room.open("Anna", "phone");
    await visit(phone, `/zeit/${gameId}`);
    await phone.getByLabel("Dein Name").fill("Anna");
    await phone.getByRole("button", { name: "Mitspielen" }).click();
    await expect(host.getByRole("row")).toHaveCount(2);

    await host.getByRole("button", { name: "Runde 1 starten" }).click();
    await hold(phone);
    await expect(tv.getByRole("timer")).toHaveText(/0:00,\d/, { timeout: 10_000 });
    const started = Date.now();
    // The Host's page hears of the release only once the round is over by time. Its read then says so,
    // and that takes back the "tick" it would have sent: here that request never leaves the page.
    await host.route(`**/api/zeit/games/${gameId}`, async (route) => {
        if (route.request().method() !== "GET") return;
        await host.waitForTimeout(Math.max(0, started + 1600 - Date.now()));
        await route.continue();
    });
    await phone.mouse.up();
    await expect(tv.locator("p.zeit-winner")).toHaveText("Anna");
    expect(room.errors).toEqual([]);
});
