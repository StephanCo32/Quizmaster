import { report } from "../report/client";

// A dead network answers like a failed request, so buttons never stay locked waiting for it.
export function send(url: string, init?: RequestInit) {
    return fetch(url, init).then(
        (response) => {
            if (response.status >= 500) report("request", `${response.status} ${url}`);
            return response;
        },
        () => {
            report("request", `Keine Antwort: ${url}`);
            return Response.error();
        },
    );
}

export const NO_CONNECTION = "Keine Verbindung. Prüfe das WLAN und versuch es noch einmal.";
