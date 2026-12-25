export async function duelRequest<T>(url: string, method: string, body?: unknown): Promise<T> {
    const response = await fetch(url, {
        method,
        cache: "no-store",
        headers: { "Content-Type": "application/json" },
        body: body === undefined ? undefined : JSON.stringify(body),
    });
    const payload = (await response.json().catch(() => null)) as (T & { error?: string }) | null;
    if (!response.ok || !payload) {
        throw new Error(
            payload?.error === "invalid_request"
                ? "Eingabe unvollständig oder zu lang."
                : response.status === 404
                  ? "Nicht gefunden. Bitte neu anmelden oder die Seite neu laden."
                  : (payload?.error ?? "Das hat nicht geklappt."),
        );
    }
    return payload;
}
