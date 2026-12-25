"use client";

import { useEffect, useState } from "react";

type Row = { name: string; beaten: number };

// Fetched when the Lobby comes up, which is after every game.
export function EveningStanding({ partyCode }: { partyCode: string }) {
    const [rows, setRows] = useState<Row[]>([]);

    useEffect(() => {
        let gone = false;
        void fetch(`/api/party-game/${partyCode}/evening`, { cache: "no-store" })
            .then((response) => (response.ok ? (response.json() as Promise<{ rows: Row[] }>) : null))
            .then((body) => {
                if (body && !gone) setRows(body.rows);
            })
            // Only a nice extra: the Lobby works without it.
            .catch(() => undefined);
        return () => {
            gone = true;
        };
    }, [partyCode]);

    if (rows.length === 0) return null;

    return (
        <section className="evening-standing" aria-label="Abendstand">
            <span>Abendstand</span>
            <ol>
                {rows.map((row) => (
                    <li key={row.name}>
                        <b>{row.name}</b> {row.beaten}
                    </li>
                ))}
            </ol>
        </section>
    );
}
