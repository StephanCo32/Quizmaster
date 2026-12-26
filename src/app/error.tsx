"use client";

import { RefreshCw, TriangleAlert } from "lucide-react";
import { useEffect } from "react";
import { report } from "@/lib/report/client";

export default function PageError({ error, reset }: { error: Error; reset: () => void }) {
    useEffect(() => report("error", `${error.name}: ${error.message}`), [error]);

    return (
        <main className="broadcast-shell state-screen">
            <div className="state-block error-block">
                <TriangleAlert aria-hidden="true" />
                <span className="broadcast-kicker">Da ging etwas schief</span>
                <h1>Diese Seite hat sich verschluckt.</h1>
                <p>Euer Spielstand ist gespeichert. Versuch es noch einmal.</p>
                <button className="broadcast-action" type="button" onClick={reset}>
                    <RefreshCw /> Noch einmal
                </button>
            </div>
        </main>
    );
}
