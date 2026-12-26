// Sends what went wrong to the error log. It must never cause trouble of its own.
export type ReportKind = "error" | "request" | "connection";

// A page that keeps failing says so a few times, not for ever.
const LIMIT = 20;
const seen = new Set<string>();
const queue: { kind: ReportKind; page: string; message: string; at: number }[] = [];
let sending = false;

export function report(kind: ReportKind, message: string) {
    if (typeof window === "undefined") return;
    const page = window.location.pathname.slice(0, 100);
    const key = `${kind} ${page} ${message}`;
    if (seen.has(key) || seen.size >= LIMIT) return;
    seen.add(key);
    queue.push({ kind, page, message: message.slice(0, 500) || "ohne Text", at: Date.now() });
    void flush();
}

// Without a network the entries wait here until it is back.
export async function flush() {
    if (sending) return;
    sending = true;
    try {
        while (queue.length > 0 && navigator.onLine) {
            const { at, ...entry } = queue[0];
            const response = await fetch("/api/client-errors", {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ ...entry, secondsAgo: Math.round((Date.now() - at) / 1000) }),
                keepalive: true,
            });
            if (response.status >= 500) break;
            queue.shift();
        }
    } catch {
        // Tried again with the next report or when the network returns.
    } finally {
        sending = false;
    }
}
