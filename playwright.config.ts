import { resolve } from "node:path";
import { defineConfig } from "@playwright/test";
import { appEnvironment, BASE_URL } from "./e2e/env";
import { METER_FILE } from "./e2e/usage";

// These two count every request the server makes (e2e/usage.ts), so nothing else may run beside them.
const COUNTED = /[\\/](quizmaster|duel)\.e2e\.ts$/;

// Plays the games against a local Supabase (`npx supabase start`). See docs/e2e.md.
export default defineConfig({
    testDir: "e2e",
    testMatch: "**/*.e2e.ts",
    // Every test has its own Host and Lobby, so three files run at a time on the one server and database.
    workers: 3,
    projects: [
        { name: "counted", testMatch: COUNTED, workers: 1 },
        { name: "together", testIgnore: COUNTED, dependencies: ["counted"] },
    ],
    timeout: 240_000,
    expect: { timeout: 15_000 },
    forbidOnly: Boolean(process.env.CI),
    reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
    use: {
        baseURL: BASE_URL,
        trace: process.env.CI ? "retain-on-failure" : "off",
        actionTimeout: 15_000,
        screenshot: "only-on-failure",
    },
    webServer: {
        // CI has already built with the same environment.
        command: process.env.CI ? "npm run start" : "npm run build && npm run start",
        url: BASE_URL,
        // The server notes its database requests for the usage budget (e2e/usage.ts).
        env: { ...appEnvironment(), METER_FILE, NODE_OPTIONS: `--require ${resolve("e2e/meter.cjs")}` },
        timeout: 300_000,
        reuseExistingServer: !process.env.CI,
    },
});
