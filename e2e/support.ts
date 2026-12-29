import { createHmac, randomUUID } from "node:crypto";
import { expect, type Browser, type BrowserContext, type Page, type WebSocketRoute } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { appEnvironment, BASE_URL } from "./env";
import type { createMeter } from "./usage";

export function database() {
    const environment = appEnvironment();
    return createClient(environment.NEXT_PUBLIC_SUPABASE_URL, environment.SUPABASE_SERVICE_ROLE_KEY, {
        auth: { persistSession: false },
    });
}

// A fresh Host per test, signed in with the same cookie the real sign-in would set.
export async function createHost({ contentAdmin = false } = {}) {
    const email = `e2e-${randomUUID()}@example.com`;
    const db = database();
    const { data, error } = await db.auth.admin.createUser({ email, email_confirm: true });
    if (error) throw error;
    if (contentAdmin) {
        const granted = await db.rpc("ensure_content_admin", { p_user_id: data.user.id });
        if (granted.error) throw granted.error;
    }
    const payload = Buffer.from(
        JSON.stringify({ userId: data.user.id, email, expiresAt: Date.now() + 3_600_000 }),
    ).toString("base64url");
    const signature = createHmac("sha256", appEnvironment().CONTENT_ADMIN_SECRET).update(payload).digest("base64url");
    return {
        id: data.user.id,
        cookie: { name: "quizmaster-admin-session", value: `${payload}.${signature}`, url: BASE_URL },
    };
}

export const SCREENS = {
    tv: { width: 1280, height: 720 },
    desk: { width: 1280, height: 900 },
    phone: { width: 390, height: 844 },
};

// Every browser of the evening, so that one crash anywhere fails the test.
const contexts: BrowserContext[] = [];

// The browser outlives a test, and so would the devices and their realtime connections.
export async function closeRooms() {
    await Promise.all(contexts.splice(0).map((context) => context.close()));
}

// scale: 2 for pictures a person looks at.
export function createRoom(browser: Browser, meter?: ReturnType<typeof createMeter>, scale = 1) {
    const errors: string[] = [];
    return {
        errors,
        async open(
            who: string,
            screen: keyof typeof SCREENS,
            cookie?: Awaited<ReturnType<typeof createHost>>["cookie"],
        ) {
            const context = await browser.newContext({
                viewport: SCREENS[screen],
                deviceScaleFactor: scale,
                baseURL: BASE_URL,
            });
            if (cookie) await context.addCookies([cookie]);
            meter?.watch(context);
            contexts.push(context);
            const page = await context.newPage();
            page.on("pageerror", (error) => errors.push(`${who}: ${error.message}`));
            page.on("response", (response) => {
                if (response.status() >= 500)
                    errors.push(`${who}: ${response.status()} ${new URL(response.url()).pathname}`);
            });
            return page;
        },
    };
}

// The TV cannot scroll.
export async function expectFitsScreen(page: Page) {
    await expect
        .poll(() =>
            page.evaluate(() => [
                document.documentElement.scrollWidth - window.innerWidth,
                document.documentElement.scrollHeight - window.innerHeight,
            ]),
        )
        .toEqual([0, 0]);
}

// Phones and the Host's screen scroll down, never sideways.
export async function expectNoSidewaysScroll(...pages: Page[]) {
    for (const page of pages)
        await expect
            .poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth))
            .toBeLessThanOrEqual(0);
}

// Interactions are only wired up once the page has hydrated.
export async function visit(page: Page, path: string) {
    await page.goto(path, { waitUntil: "networkidle" });
}

// Cuts a device off like a phone that drops out of the Wi-Fi. Install before the page loads.
export async function outage(page: Page) {
    const open = new Set<WebSocketRoute>();
    let down = false;
    await page.routeWebSocket(/realtime/, (socket) => {
        if (down) return void socket.close({ code: 1011 });
        socket.connectToServer();
        open.add(socket);
    });
    return {
        async down() {
            down = true;
            await page.context().setOffline(true);
            for (const socket of open) await socket.close({ code: 1011 });
            open.clear();
        },
        async up() {
            down = false;
            await page.context().setOffline(false);
        },
    };
}
