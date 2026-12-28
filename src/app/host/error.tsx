"use client";

import { RefreshCw, TriangleAlert } from "lucide-react";

export default function HostError({ reset }: { reset: () => void }) {
    return (
        <main className="broadcast-shell state-screen">
            <div className="state-block error-block">
                <TriangleAlert aria-hidden="true" />
                <span className="broadcast-kicker">Verbindung unterbrochen</span>
                <h1>Die Spielleitung ist gerade nicht erreichbar.</h1>
                <p>Euer Spielstand ist gespeichert. Versuch es noch einmal.</p>
                <button className="broadcast-action" type="button" onClick={reset}>
                    <RefreshCw /> Noch einmal
                </button>
                <form action="/api/auth/sign-out" method="post">
                    <button className="back-link" type="submit">
                        Neu anmelden
                    </button>
                </form>
            </div>
        </main>
    );
}
