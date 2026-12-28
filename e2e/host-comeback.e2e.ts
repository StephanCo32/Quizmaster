import { randomUUID } from "node:crypto";
import { expect, test, type Browser } from "@playwright/test";
import { createServerClient } from "@supabase/ssr";
import { appEnvironment, BASE_URL } from "./env";
import { database } from "./support";

// A Host who signed in by mail a few days ago: the access token in the cookie has run out, and the
// server has to renew it before it can show anything.
async function oldLogin(browser: Browser, { revoked = false } = {}) {
    const environment = appEnvironment();
    const email = `e2e-${randomUUID()}@example.com`;
    const link = await database().auth.admin.generateLink({ type: "magiclink", email });
    if (link.error) throw link.error;
    const jar = new Map<string, string>();
    const client = createServerClient(
        environment.NEXT_PUBLIC_SUPABASE_URL,
        environment.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
        {
            cookies: {
                getAll: () => [...jar].map(([name, value]) => ({ name, value })),
                setAll: (cookies) => cookies.forEach(({ name, value }) => jar.set(name, value)),
            },
        },
    );
    const signedIn = await client.auth.verifyOtp({ type: "email", token_hash: link.data.properties.hashed_token });
    if (signedIn.error) throw signedIn.error;
    const session = { ...signedIn.data.session!, expires_at: Math.floor(Date.now() / 1000) - 3600 };
    if (revoked) session.refresh_token = "gone";
    const name = [...jar.keys()][0].replace(/\.\d+$/, "");
    const value = `base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`;

    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await context.addCookies([{ name, value, url: BASE_URL }]);
    return { context, page: await context.newPage(), email, name, value };
}

test("an old login is renewed when the Host comes back", async ({ browser }) => {
    const { context, page, email, name, value } = await oldLogin(browser);
    await page.goto("/host");
    await expect(page.getByText(email)).toBeAttached();
    await expect(page.locator('input[type="email"]')).toHaveCount(0);
    // The renewed login is kept, so the next visit does not depend on the old one.
    const kept = (await context.cookies()).find((cookie) => cookie.name === name);
    expect(kept?.value).not.toBe(value);
    await page.reload();
    await expect(page.getByText(email)).toBeAttached();
    await context.close();
});

test("a login that cannot be renewed leads to the sign-in", async ({ browser }) => {
    const { context, page } = await oldLogin(browser, { revoked: true });
    await page.goto("/host");
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await context.close();
});

test("signing out clears even a login that is broken", async ({ browser }) => {
    const { context, page } = await oldLogin(browser, { revoked: true });
    const answer = await context.request.post("/api/auth/sign-out", { maxRedirects: 0 });
    expect(answer.status()).toBe(303);
    expect((await context.cookies()).filter((cookie) => cookie.name.startsWith("sb-"))).toEqual([]);
    await page.goto("/host");
    await expect(page.locator('input[type="email"]')).toBeVisible();
    await context.close();
});
