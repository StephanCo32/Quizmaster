import { execSync } from "node:child_process";

export const BASE_URL = "http://localhost:3000";

let cached: Record<string, string> | undefined;

// Taken from the environment when set (CI), otherwise from the running local Supabase.
export function appEnvironment() {
    if (cached) return cached;
    let {
        NEXT_PUBLIC_SUPABASE_URL: url,
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: publishable,
        SUPABASE_SERVICE_ROLE_KEY: service,
    } = process.env;
    if (!url || !publishable || !service) {
        const status = Object.fromEntries(
            execSync("npx supabase status -o env", { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })
                .split("\n")
                .flatMap((line) => {
                    const match = /^(\w+)="?(.*?)"?$/.exec(line);
                    return match ? [[match[1], match[2]]] : [];
                }),
        );
        url = status.API_URL;
        publishable = status.PUBLISHABLE_KEY;
        service = status.SERVICE_ROLE_KEY;
    }
    // The tests create and change data freely, so they must never reach a hosted project.
    if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(url))
        throw new Error("e2e tests only run against a local Supabase");
    cached = {
        NEXT_PUBLIC_SUPABASE_URL: url,
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: publishable,
        SUPABASE_SERVICE_ROLE_KEY: service,
        CONTENT_ADMIN_SECRET: process.env.CONTENT_ADMIN_SECRET ?? "local-e2e-secret",
        APP_URL: BASE_URL,
    };
    return cached;
}
