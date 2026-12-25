// A dead network answers like a failed request, so buttons never stay locked waiting for it.
export function send(url: string, init?: RequestInit) {
    return fetch(url, init).catch(() => Response.error());
}

export const NO_CONNECTION = "Keine Verbindung. Prüfe das WLAN und versuch es noch einmal.";
