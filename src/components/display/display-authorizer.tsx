"use client";

import { MonitorUp, Radio, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { PartyProjection } from "@/lib/supabase/database.types";
import { send } from "@/lib/ui/send";

export function DisplayAuthorizer({ parties }: { parties: PartyProjection[] }) {
    const router = useRouter();
    const [busyPartyId, setBusyPartyId] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    async function authorize(partyId: string) {
        setBusyPartyId(partyId);
        setError(null);
        const response = await send("/api/display/session", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ partyId, commandId: crypto.randomUUID() }),
        });
        if (!response.ok) {
            setError("Der Fernseher konnte nicht verbunden werden.");
            setBusyPartyId(null);
            return;
        }
        const { partyCode } = (await response.json()) as { partyCode: string };
        router.push(`/display/${partyCode}`);
    }

    async function revoke(partyId: string) {
        setBusyPartyId(partyId);
        setError(null);
        const response = await send(`/api/display/session/${partyId}`, { method: "DELETE" });
        if (!response.ok) setError("Die Verbindung konnte nicht getrennt werden.");
        setBusyPartyId(null);
    }

    return (
        <main className="broadcast-shell">
            <header className="broadcast-header">
                <Link className="broadcast-brand" href="/host">
                    <span className="broadcast-mark">Q</span>
                    <span>Quizmaster</span>
                </Link>
                <span className="signal-chip">
                    <Radio size={16} /> Fernseher
                </span>
            </header>
            <div className="dashboard-grid">
                <section className="dashboard-stage">
                    <p className="broadcast-kicker">Gemeinsamer Bildschirm</p>
                    <h1>Fernseher verbinden</h1>
                    <p>Wähle eine Lobby. Dieser Browser zeigt sie dann nur noch an und wird als Host abgemeldet.</p>
                    {error && (
                        <div className="status-notice status-error" role="alert">
                            {error}
                        </div>
                    )}
                    <div className="party-list">
                        {parties.map((party) => (
                            <div className="party-row" key={party.party_id}>
                                <span className="party-index">{party.party_code}</span>
                                <div>
                                    <strong>Lobby {party.party_code}</strong>
                                    <span>{party.display_active ? "Fernseher verbunden" : "Kein Fernseher"}</span>
                                </div>
                                {party.display_active ? (
                                    <button
                                        className="icon-button"
                                        type="button"
                                        disabled={busyPartyId === party.party_id}
                                        onClick={() => void revoke(party.party_id)}
                                        title={`Fernseher von ${party.party_code} trennen`}
                                        aria-label={`Fernseher von ${party.party_code} trennen`}
                                    >
                                        <X aria-hidden="true" />
                                    </button>
                                ) : (
                                    <button
                                        className="icon-button"
                                        type="button"
                                        disabled={busyPartyId === party.party_id}
                                        onClick={() => void authorize(party.party_id)}
                                        title={`Fernseher für ${party.party_code} verbinden`}
                                        aria-label={`Fernseher für ${party.party_code} verbinden`}
                                    >
                                        <MonitorUp aria-hidden="true" />
                                    </button>
                                )}
                            </div>
                        ))}
                    </div>
                </section>
            </div>
        </main>
    );
}
