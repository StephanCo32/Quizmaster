import { randomUUID } from "node:crypto";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { IMPORT_KEY } from "../src/lib/hammer/amazon";
import { STARTER_ITEMS } from "../src/lib/hammer/items";
import { join } from "./quizmaster-steps";
import { closeRooms, createHost, createRoom, expectFitsScreen, expectNoSidewaysScroll, outage, visit } from "./support";

test.afterEach(closeRooms);

const NAMES = ["Anna", "Ben", "Carla", "David", "Emre", "Frieda", "Gustav", "Hannelore"];

// A Lobby with its Players, the TV and "Unter dem Hammer" chosen.
async function openAuction(browser: Browser, names: string[]) {
    const account = await createHost();
    const room = createRoom(browser);
    const host = await room.open("host", "desk", account.cookie);
    await host.setViewportSize({ width: 1366, height: 768 });
    await visit(host, "/host");
    await host.getByRole("button", { name: "Neue Lobby" }).click();
    await host.waitForURL(/\/host\/parties\//);
    const partyId = host.url().split("/").pop()!;
    const code = (await host.getByText(/^Lobby [A-Z0-9]{6}$/).innerText()).split(" ")[1];
    const tv = await room.open("tv", "tv", account.cookie);
    const paired = await tv.request.post("/api/display/session", { data: { partyId, commandId: randomUUID() } });
    expect(paired.ok()).toBe(true);
    await visit(tv, `/display/${code}`);
    const phones: Page[] = [];
    for (const name of names) phones.push(await join(room, code, name));
    await expect(host.getByRole("list", { name: "Spieler in der Lobby" }).getByRole("listitem")).toHaveCount(
        names.length,
    );
    await host.screenshot({ path: "test-results/hammer-lobby.png", fullPage: true });
    // The games and their start buttons fit the Host's laptop.
    await expect(host.getByRole("button", { name: "Auktion eröffnen" })).toBeInViewport({ ratio: 1 });
    await expect(host.getByRole("link", { name: "Gegenstände verwalten" })).toBeInViewport({ ratio: 1 });
    await host.screenshot({ path: "test-results/hammer-lobby-laptop.png" });
    await host.getByRole("button", { name: "Auktion eröffnen" }).click();
    await host.waitForURL(/\/host\/hammer\//);
    for (const phone of phones) await expect(phone.getByText("Gleich kommt ein Gegenstand")).toBeVisible();
    const gameId = host.url().split("/").pop()!;
    return { account, room, host, tv, phones, code, gameId };
}

const row = (host: Page, name: string) => host.getByRole("row").filter({ hasText: name });
const moneyOf = (host: Page, name: string) => row(host, name).getByRole("cell").nth(1);
const call = (host: Page, title: string) => host.getByRole("button", { name: `Aufrufen: ${title}` }).click();

async function countdown(host: Page, seconds: number) {
    await host.getByText("Einstellungen", { exact: true }).click();
    await host.getByLabel("Countdown in s").fill(String(seconds));
    await host.getByRole("button", { name: "Einstellungen speichern" }).click();
    await expect(host.getByLabel("Countdown in s")).toBeHidden();
}

async function bid(phone: Page, amount: number) {
    await phone.getByLabel("Eigener Betrag in Euro").fill(String(amount));
    await phone.getByRole("button", { name: "Bieten", exact: true }).click();
}

test("eight Players bid Unter dem Hammer", async ({ browser }) => {
    const { room, host, tv, phones, gameId } = await openAuction(browser, NAMES);
    await expect(host.getByRole("row")).toHaveCount(8);
    await expect(tv.getByText("Jeder startet mit 1.000 €")).toBeVisible();
    await expectFitsScreen(tv);
    await tv.screenshot({ path: "test-results/hammer-tv-start.png" });
    await host.screenshot({ path: "test-results/hammer-host-start.png" });
    // Long enough that nothing runs out while the test looks around.
    await countdown(host, 120);

    const [uno, watch, pet] = STARTER_ITEMS;
    await call(host, uno.title);
    await expect(tv.getByRole("heading", { name: uno.title })).toBeVisible();
    // The worth and where it comes from stay with the Host.
    for (const page of [tv, phones[0]]) expect(await page.content()).not.toContain("Otto und Rossmann");
    const shown = await (await tv.request.get(`/api/hammer/screen/${gameId}`)).text();
    expect(shown).not.toContain('"value"');
    await expectFitsScreen(tv);
    await tv.screenshot({ path: "test-results/hammer-tv-open.png" });
    await phones[0].screenshot({ path: "test-results/hammer-phone-open.png" });

    // Everybody taps the same bid at once: exactly one leads.
    await Promise.all(phones.map((phone) => phone.getByRole("button", { name: "1 € bieten" }).click({ force: true })));
    await expect(tv.locator(".ham-bidbox strong")).toHaveText("1 €");
    await expect
        .poll(async () => (await Promise.all(phones.map((p) => p.getByText("Du führst!").count()))).join(""))
        .toMatch(/^0*10*$/);

    // Nobody outbids themselves, so somebody else goes first if Anna already leads.
    if (await phones[0].getByText("Du führst!").isVisible()) await bid(phones[1], 10);
    await bid(phones[0], 20);
    await expect(phones[0].getByText("Du führst!")).toBeVisible();
    await expect(phones[0].getByText("Du kannst dich nicht selbst überbieten.")).toBeVisible();
    await phones[1].getByRole("button", { name: "+5 € → 25 €" }).dblclick();
    await expect(tv.locator(".ham-bidbox strong")).toHaveText("25 €");
    await expect(phones[0].getByText("Überboten von Ben!")).toBeVisible();
    await expect(phones[2].getByText("von Ben")).toBeVisible();
    await tv.screenshot({ path: "test-results/hammer-tv-bids.png" });
    await host.screenshot({ path: "test-results/hammer-host-open.png" });
    await phones[0].screenshot({ path: "test-results/hammer-phone-outbid.png" });
    await phones[1].screenshot({ path: "test-results/hammer-phone-leading.png" });
    // Everything the Host needs during a lot fits a laptop with eight Players.
    await expect(host.getByRole("button", { name: "Zuschlag jetzt" })).toBeInViewport({ ratio: 1 });
    await expect(host.getByRole("button", { name: "Aufrufen: Apple AirTag" })).toBeInViewport();
    await expect(host.getByRole("button", { name: "Geld ändern: Hannelore" })).toBeInViewport({ ratio: 1 });

    await host.getByRole("button", { name: "Zuschlag jetzt" }).click();
    await expect(tv.getByRole("heading", { name: "Verkauft!" })).toBeVisible();
    await expect(tv.getByRole("heading", { name: "Ben zahlt 25 €" })).toBeVisible();
    await expect(phones[1].getByRole("heading", { name: "Gehört dir!" })).toBeVisible();
    await expect(moneyOf(host, "Ben")).toHaveText("975 €");
    await expectFitsScreen(tv);
    await tv.screenshot({ path: "test-results/hammer-tv-sold.png" });
    await phones[1].screenshot({ path: "test-results/hammer-phone-won.png" });

    // A wrong hammer is taken back, and the item can come up again.
    await host.getByRole("button", { name: "Letzten Zuschlag zurücknehmen" }).click();
    await host.getByRole("button", { name: "Zurücknehmen", exact: true }).click();
    await expect(moneyOf(host, "Ben")).toHaveText("1.000 €");
    await call(host, uno.title);
    await expect(phones[1].getByRole("button", { name: "1 € bieten" })).toBeEnabled();
    await bid(phones[1], 10);
    await expect(tv.locator(".ham-bidbox strong")).toHaveText("10 €");
    await host.getByRole("button", { name: "Zuschlag jetzt" }).click();
    await expect(moneyOf(host, "Ben")).toHaveText("990 €");
    await expect(host.getByRole("button", { name: `Aufrufen: ${uno.title}` })).toHaveCount(0);

    // Left alone, the hammer falls by itself.
    await countdown(host, 3);
    await call(host, watch.title);
    await expect(phones[0].getByText(watch.title)).toBeVisible();
    await bid(phones[0], 40);
    await expect(tv.getByRole("heading", { name: "Anna zahlt 40 €" })).toBeVisible({ timeout: 20_000 });
    await expect(phones[0].getByRole("heading", { name: "Gehört dir!" })).toBeVisible();
    await expect(moneyOf(host, "Anna")).toHaveText("960 €");

    // Without a bid nothing happens until the Host calls it off.
    await call(host, pet.title);
    await expect(host.getByRole("button", { name: "Zuschlag jetzt" })).toBeDisabled();
    await host.getByRole("button", { name: "Pause" }).click();
    await expect(tv.getByRole("heading", { name: "Kurze Pause" })).toBeVisible();
    await expect(phones[2].getByRole("button", { name: "1 € bieten" })).toBeDisabled();
    await host.getByRole("button", { name: "Weiter", exact: true }).click();
    await host.getByRole("button", { name: "Abbrechen", exact: true }).click();
    await expect(tv.getByRole("heading", { name: "Der Auktionator sucht aus …" })).toBeVisible();

    // Money by hand, and a Player out and in again.
    await host.getByRole("button", { name: "Geld ändern: Carla" }).click();
    await host.getByLabel("Geld in €", { exact: true }).fill("1500");
    await host.getByRole("button", { name: "Speichern", exact: true }).click();
    await expect(moneyOf(host, "Carla")).toHaveText("1.500 €");
    await host.getByRole("button", { name: "Rausnehmen: David" }).click();
    await expect(phones[3].getByText("Du schaust gerade zu.")).toBeVisible();
    await host.getByRole("button", { name: "Wieder reinholen: David" }).click();
    await expect(phones[3].getByText("Du schaust gerade zu.")).toHaveCount(0);

    // The settlement, one item after the other.
    await host.getByRole("button", { name: "Zur Abrechnung" }).click();
    await host.getByRole("button", { name: "Abrechnen", exact: true }).click();
    await expect(tv.getByRole("heading", { name: "Jetzt wird abgerechnet" })).toBeVisible();
    await host.getByRole("button", { name: "Nächstes Stück aufdecken" }).click();
    await expect(tv.getByRole("heading", { name: "+3 € für Ben" })).toBeVisible();
    await expect(tv.getByRole("list")).toHaveCount(0);
    await expectFitsScreen(tv);
    await tv.screenshot({ path: "test-results/hammer-tv-reveal.png" });
    await host.getByRole("button", { name: "Nächstes Stück aufdecken" }).click();
    // Ben: 990 + 13, Anna: 960 + 20, Carla: 1500.
    await expect(tv.getByRole("heading", { name: "Carla gewinnt!" })).toBeVisible();
    await expect(tv.getByRole("listitem")).toHaveCount(8);
    await expect(phones[2].getByRole("heading", { name: "Platz 1!" })).toBeVisible();
    await expectFitsScreen(tv);
    await tv.screenshot({ path: "test-results/hammer-tv-winner.png" });
    await host.screenshot({ path: "test-results/hammer-host-over.png", fullPage: true });
    await phones[1].screenshot({ path: "test-results/hammer-phone-over.png" });

    await expectNoSidewaysScroll(host, ...phones);
    await host.setViewportSize({ width: 390, height: 844 });
    await expectNoSidewaysScroll(host);
    await host.screenshot({ path: "test-results/hammer-host-phone.png" });

    // The evening counts it.
    await host.setViewportSize({ width: 1366, height: 768 });
    await host.getByRole("button", { name: "Spiel wechseln" }).click();
    await expect(host.getByRole("region", { name: "Abendstand" }).getByRole("listitem").first()).toContainText("Carla");
    await expect(host.getByRole("button", { name: "Letzte Auktion weiterspielen" })).toBeVisible();
    await host.screenshot({ path: "test-results/hammer-lobby-after.png", fullPage: true });
    expect(room.errors).toEqual([]);
});

test("the Host keeps the items of Unter dem Hammer", async ({ browser }) => {
    const account = await createHost();
    const room = createRoom(browser);
    const host = await room.open("host", "desk", account.cookie);
    await visit(host, "/host/hammer");
    const count = STARTER_ITEMS.length;
    const heading = (all: number) => host.getByRole("heading", { name: `${all} Gegenstände, ${all} noch nicht` });
    await expect(heading(count)).toBeVisible();

    await host.locator('input[accept=".csv,text/csv"]').setInputFiles({
        name: "dinge.csv",
        mimeType: "text/csv",
        buffer: Buffer.from("Name;Wert;Sterne\nTüröffner;12,50;3,5\n", "latin1"),
    });
    await expect(host.getByText("1 Gegenstände übernommen.")).toBeVisible();
    await expect(heading(count + 1)).toBeVisible();
    await host.getByRole("button", { name: "Löschen: Türöffner" }).click();
    await host.getByRole("button", { name: "Löschen", exact: true }).click();
    await expect(heading(count)).toBeVisible();

    // What the bookmarklet hands over fills the form.
    const page = {
        name: "Spülbecken Organizer",
        price: "14,99€",
        stars: "4,5 von 5 Sternen",
        ratings: "(355)",
        url: "https://www.amazon.de/x/dp/B0DNFLBW3Z/?ref=1",
    };
    await visit(host, "/host/hammer");
    await host.goto(`/host/hammer${IMPORT_KEY}${encodeURIComponent(JSON.stringify(page))}`);
    await expect(host.getByLabel("Name", { exact: true })).toHaveValue("Spülbecken Organizer");
    await expect(host.getByLabel("Wahrer Wert", { exact: false })).toHaveValue("15");
    await expect(host.getByLabel("Quelle", { exact: false })).toHaveValue("https://www.amazon.de/dp/B0DNFLBW3Z");
    expect(new URL(host.url()).hash).toBe("");

    // A photo from the device is stored and shown.
    const png = await host.screenshot({ clip: { x: 0, y: 0, width: 300, height: 200 } });
    await host
        .locator('input[accept="image/*"]')
        .setInputFiles({ name: "foto.png", mimeType: "image/png", buffer: png });
    await expect(host.getByLabel("Bild-Link", { exact: false })).toHaveValue(/caption-pictures\/.+\.jpg$/);
    await host.getByRole("button", { name: "Speichern" }).click();
    await expect(host.getByText("„Spülbecken Organizer“ gespeichert.")).toBeVisible();
    await expect(heading(count + 1)).toBeVisible();
    await host.getByText("Von Amazon übernehmen").click();
    await expect(host.getByRole("link", { name: "Zum Hammer" })).toHaveAttribute("href", /^javascript:/);
    await host.setViewportSize({ width: 1366, height: 768 });
    await host.screenshot({ path: "test-results/hammer-items.png" });
    await expectNoSidewaysScroll(host);
    await host.setViewportSize({ width: 390, height: 844 });
    await expectNoSidewaysScroll(host);
    expect(room.errors).toEqual([]);
});

test("Unter dem Hammer survives a lost network and reloads", async ({ browser }) => {
    const { room, host, tv, code } = await openAuction(browser, ["Anna", "Ben"]);
    await countdown(host, 60);
    const [uno] = STARTER_ITEMS;
    await host.getByRole("button", { name: `Aufrufen: ${uno.title}` }).dblclick();
    await expect(host.getByRole("button", { name: "Zuschlag jetzt" })).toBeVisible();

    let network!: Awaited<ReturnType<typeof outage>>;
    const carla = await join(room, code, "Carla", async (phone) => (network = await outage(phone)));
    await expect(carla.getByRole("button", { name: "1 € bieten" })).toBeEnabled();
    await expect(host.getByRole("row")).toHaveCount(3);

    // A bid without network is sent again until it gets there.
    await network.down();
    await carla.getByRole("button", { name: "1 € bieten" }).click();
    await carla.waitForTimeout(700);
    await network.up();
    await expect(carla.getByText("Du führst!")).toBeVisible({ timeout: 20_000 });

    await carla.reload({ waitUntil: "networkidle" });
    await expect(carla.getByText("Du führst!")).toBeVisible();
    await host.reload({ waitUntil: "networkidle" });
    await tv.reload({ waitUntil: "networkidle" });
    await expect(host.getByText("Carla führt mit 1 €")).toBeVisible();
    await expect(tv.getByText("von Carla")).toBeVisible();
    // Cancelling bids is asked about, and the item stays on offer although the page was loaded mid-lot.
    await host.getByRole("button", { name: "Abbrechen", exact: true }).click();
    await host.getByRole("button", { name: "Verwerfen" }).click();
    await host.getByRole("button", { name: `Aufrufen: ${uno.title}` }).click();
    await expect(carla.getByRole("button", { name: "1 € bieten" })).toBeEnabled();
    await carla.getByRole("button", { name: "1 € bieten" }).click();
    await expect(host.getByText("Carla führt mit 1 €")).toBeVisible();
    await host.getByRole("button", { name: "Zuschlag jetzt" }).dblclick();
    await expect(moneyOf(host, "Carla")).toHaveText("999 €");
    await expect(carla.getByRole("heading", { name: "Gehört dir!" })).toBeVisible();
    // The failed requests of the outage are expected, crashes are not.
    expect(room.errors).toEqual([]);
});
