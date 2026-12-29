import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

// `npm run screenshots` photographs every view of every game into screenshots/.
// One game only: `npm run screenshots -- -g rangelei`.
export default defineConfig({
    ...base,
    testDir: "shots",
    testMatch: "*.shots.ts",
    projects: undefined,
    workers: 1,
});
