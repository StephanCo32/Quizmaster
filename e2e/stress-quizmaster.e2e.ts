import { expect, test, type Page } from "@playwright/test";
import { addRounds, captionBy, join, openParty, revealAll, voteOnce } from "./quizmaster-steps";
import { closeRooms, createHost, createRoom, outage, visit } from "./support";

const NAMES = ["Anna", "Ben", "Carla", "David"];

// What goes wrong on a real evening: dead Wi-Fi, reloads, closed tabs, double taps.
test.afterEach(closeRooms);

test("Quizmaster survives phones that drop out, reload and double-tap", async ({ browser }) => {
    const account = await createHost({ contentAdmin: true });
    const room = createRoom(browser);
    const { host, tv, party, templates } = await openParty(room, account);

    const phones: Page[] = [];
    let wifi!: Awaited<ReturnType<typeof outage>>;
    for (const name of NAMES)
        phones.push(
            await join(room, party.party_code, name, async (phone) => {
                if (name === "Ben") wifi = await outage(phone);
            }),
        );
    const [anna, ben, carla, david] = phones;
    for (const phone of phones) await phone.getByRole("button", { name: /i am ready/i }).click();
    await expect(tv.getByText("4 ready")).toBeVisible();

    await test.step("a closed tab comes back as the same Player", async () => {
        await visit(david, "/");
        await visit(david, `/join/${party.party_code}`);
        await expect(david).toHaveURL(/\/play\//);
        await expect(tv.getByText("4 Players")).toBeVisible();
    });

    await addRounds(host, templates);

    await test.step("a phone that slept through the start catches up", async () => {
        await wifi.down();
        await expect(ben.getByText(/disconnected|reconnecting|connecting/i)).toBeVisible();
        await host.getByRole("button", { name: /start captioning/i }).dblclick();
        await expect(anna.getByLabel("Caption")).toBeVisible();
        await wifi.up();
        await expect(ben.getByLabel("Caption")).toBeVisible({ timeout: 30_000 });
        await expect(ben.getByText(/disconnected|reconnecting/i)).toBeHidden();
    });

    await test.step("a caption sent into a dead network can be sent again", async () => {
        await carla.route("**/caption", (route) => route.abort(), { times: 1 });
        await carla.getByLabel("Caption").fill(captionBy("Carla"));
        const submit = carla.getByRole("button", { name: /submit caption/i });
        await submit.click();
        await expect(carla.getByRole("alert").filter({ hasText: /connection/i })).toBeVisible();
        await submit.click();
        await expect(carla.getByText("Saved ✓")).toBeVisible();
    });

    await test.step("a reload keeps what was written", async () => {
        await carla.reload({ waitUntil: "networkidle" });
        await expect(carla.getByLabel("Caption")).toHaveValue(captionBy("Carla"));
    });

    for (const [index, phone] of [anna, ben, david].entries()) {
        await phone.getByLabel("Caption").fill(captionBy(["Anna", "Ben", "David"][index]));
        await phone.getByRole("button", { name: /submit caption/i }).click();
        await expect(phone.getByText("Saved ✓")).toBeVisible();
    }
    await expect(tv.locator(".display-candidate")).toHaveCount(5, { timeout: 30_000 });

    await test.step("a reload in the middle of a turn keeps the turn", async () => {
        await expect
            .poll(
                async () =>
                    (
                        await Promise.all(
                            phones.map((phone) => phone.getByRole("heading", { name: "Your turn!" }).isVisible()),
                        )
                    ).filter(Boolean).length,
            )
            .toBe(1);
        for (const phone of phones) await phone.reload({ waitUntil: "networkidle" });
        await tv.reload({ waitUntil: "networkidle" });
        await expect(tv.locator(".display-candidate")).toHaveCount(5);
    });

    // Every ballot is a double tap.
    for (let turn = 0; turn < phones.length; turn++)
        await voteOnce(tv, phones, (phone) => phone.getByRole("button", { name: /submit answer/i }).dblclick());

    await test.step("a ballot counts once however often it is tapped", async () => {
        await revealAll(host);
        await host.getByRole("button", { name: "Show results" }).dblclick();
        await expect(tv.getByRole("heading", { name: "Results" })).toBeVisible();
        // Three Players vote for Anna and Anna for Ben.
        await host.getByRole("button", { name: "Next round" }).dblclick();
        await expect(anna.getByText("3 points").first()).toBeVisible();
    });

    await test.step("latecomers are told what is going on", async () => {
        const late = await room.open("late", "phone");
        await visit(late, `/join/${party.party_code}`);
        await late.getByLabel("Nickname").fill("Late");
        await late.getByRole("button", { name: /join lobby/i }).click();
        await expect(
            late
                .getByRole("alert")
                .or(late.getByRole("heading", { name: /look at the screen|write a caption|next round/i }))
                .first(),
        ).toBeVisible();
    });

    expect(room.errors).toEqual([]);
});

test("a Host button still works when a Player acts at the same moment", async ({ browser }) => {
    const account = await createHost({ contentAdmin: true });
    const room = createRoom(browser);
    const { host, party } = await openParty(room, account);
    const phone = await join(room, party.party_code, "Anna");
    await expect(host.getByRole("button", { name: "Remove Anna" })).toBeEnabled();

    // Holds the Host's command back until the phone has moved the session on.
    const answers: number[] = [];
    host.on("response", (response) => {
        if (response.url().endsWith("/lobby") && response.request().method() === "PATCH")
            answers.push(response.status());
    });
    await host.route(
        "**/lobby",
        async (route) => {
            await phone.getByRole("button", { name: /i am ready/i }).click();
            await phone.waitForLoadState("networkidle");
            await expect(phone.getByRole("button", { name: /i am ready/i })).toBeHidden();
            await route.continue();
        },
        { times: 1 },
    );
    await host.getByRole("button", { name: "Close joining" }).click();

    await expect(host.getByRole("button", { name: "Open joining" })).toBeVisible();
    await expect(host.getByText("Something changed just now")).toBeHidden();
    // Refused once for the old revision, then accepted.
    expect(answers).toEqual([409, 200]);
    expect(room.errors).toEqual([]);
});
