// What an evening costs on the free plans: database requests, realtime messages, app requests and traffic.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, type BrowserContext } from "@playwright/test";

export const METER_FILE = resolve("test-results/.meter-supabase.jsonl");

const serverLines = () => {
    try {
        return readFileSync(METER_FILE, "utf8").split("\n").filter(Boolean);
    } catch {
        return [];
    }
};

export function createMeter() {
    const start = serverLines().length;
    const browser = { appRequests: 0, appBytes: 0, realtimeMessages: 0 };
    return {
        watch(context: BrowserContext) {
            context.on("requestfinished", (request) => {
                if (!new URL(request.url()).pathname.startsWith("/api/")) return;
                browser.appRequests += 1;
                void request
                    .sizes()
                    .then((size) => {
                        browser.appBytes += size.responseBodySize + size.responseHeadersSize;
                    })
                    .catch(() => undefined);
            });
            context.on("page", (page) =>
                page.on("websocket", (socket) =>
                    socket.on("framereceived", ({ payload }) => {
                        // Heartbeats and joins are free; broadcasts are what the plan counts.
                        if (
                            String(payload).includes("projection-invalidated") ||
                            String(payload).includes('"broadcast"')
                        )
                            browser.realtimeMessages += 1;
                    }),
                ),
            );
        },
        read() {
            const lines = serverLines()
                .slice(start)
                .map((line) => JSON.parse(line) as { path: string; bytes: number });
            const byPath = new Map<string, number>();
            for (const { path } of lines) {
                const name = path.replace(/[0-9a-f-]{36}/g, ":id");
                byPath.set(name, (byPath.get(name) ?? 0) + 1);
            }
            return {
                ...browser,
                databaseRequests: lines.length,
                databaseBytes: lines.reduce((sum, line) => sum + line.bytes, 0),
                top: [...byPath].sort((a, b) => b[1] - a[1]).slice(0, 12),
            };
        },
    };
}

// About one and a half times what the evening needed when these were set (docs/verbrauch.md). Going over
// them means something asks far more often than before, the way the first version of this app did.
const BUDGETS = {
    quizmaster: { appRequests: 600, realtimeMessages: 900, databaseRequests: 800, databaseBytes: 3_000_000 },
    duel: { appRequests: 60, realtimeMessages: 40, databaseRequests: 110, databaseBytes: 1_500_000 },
};

export function expectWithinBudget(
    name: keyof typeof BUDGETS,
    usage: ReturnType<ReturnType<typeof createMeter>["read"]>,
) {
    console.log(`usage ${name} ${JSON.stringify(usage)}`);
    // An empty count would pass every limit while measuring nothing.
    for (const [key, limit] of Object.entries(BUDGETS[name]) as [keyof (typeof BUDGETS)["duel"], number][]) {
        expect.soft(usage[key], `${name}: ${key} counted`).toBeGreaterThan(0);
        expect.soft(usage[key], `${name}: ${key} over budget`).toBeLessThanOrEqual(limit);
    }
}
