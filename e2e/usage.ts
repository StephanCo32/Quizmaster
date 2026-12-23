// What an evening costs on the free plans: database requests, realtime messages, app requests and traffic.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { BrowserContext } from "@playwright/test";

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
                void request.sizes().then((size) => { browser.appBytes += size.responseBodySize + size.responseHeadersSize; }).catch(() => undefined);
            });
            context.on("page", (page) => page.on("websocket", (socket) => socket.on("framereceived", ({ payload }) => {
                // Heartbeats and joins are free; broadcasts are what the plan counts.
                if (String(payload).includes("lobby_invalidated") || String(payload).includes('"broadcast"')) browser.realtimeMessages += 1;
            })));
        },
        read() {
            const lines = serverLines().slice(start).map((line) => JSON.parse(line) as { path: string; bytes: number });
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
