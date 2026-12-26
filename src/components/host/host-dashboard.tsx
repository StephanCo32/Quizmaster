"use client";

import { CirclePlus, LogOut, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { GameKind } from "@/lib/party-game/types";
import type { PartyProjection } from "@/lib/supabase/database.types";
import { send } from "@/lib/ui/send";

type HostDashboardProps = {
    hostEmail: string;
    parties: PartyProjection[];
    // What each Lobby is playing, by Party.
    games?: Record<string, GameKind | null>;
    isContentAdmin?: boolean;
    initialCreateStatus?: "idle" | "creating" | "error";
};

const GAME_NAMES: Record<GameKind, string> = {
    quizmaster: "Quizmaster",
    duell: "Duell um die Geld",
    zeit: "Zeitauktion",
    leitung: "Heiße Leitung",
};
const date = new Intl.DateTimeFormat("de-DE", { dateStyle: "medium", timeZone: "Europe/Berlin" });

export function HostDashboard({
    hostEmail,
    parties,
    games = {},
    isContentAdmin = false,
    initialCreateStatus = "idle",
}: HostDashboardProps) {
    const router = useRouter();
    const [createStatus, setCreateStatus] = useState(initialCreateStatus);
    const [deleting, setDeleting] = useState<string | null>(null);
    const [asking, setAsking] = useState<PartyProjection | null>(null);
    const [message, setMessage] = useState("");

    const post = (url: string, body: object) =>
        send(url, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ commandId: crypto.randomUUID(), ...body }),
        });

    async function createLobby() {
        setCreateStatus("creating");
        const response = await post("/api/host/parties", { expectedRevision: 0 });
        if (!response.ok) return setCreateStatus("error");
        const party = (await response.json()) as { party_id: string };
        router.push(`/host/parties/${party.party_id}`);
    }

    // Only a closed Lobby can be deleted, so an open one is closed on the way.
    async function deleteLobby(party: PartyProjection) {
        setDeleting(party.party_id);
        setMessage("");
        const url = `/api/host/parties/${party.party_id}/lifecycle`;
        let revision = party.revision;
        let ok = true;
        if (party.game_session_state !== "finished") {
            const closed = await post(url, { action: "close", expectedRevision: revision });
            ok = closed.ok;
            if (ok) revision = ((await closed.json()) as { revision: number }).revision;
        }
        if (ok) ok = (await post(url, { action: "delete", expectedRevision: revision })).ok;
        setDeleting(null);
        if (!ok) setMessage("Die Lobby konnte nicht gelöscht werden. Bitte noch einmal.");
        router.refresh();
    }

    return (
        <main className="broadcast-shell" lang="de">
            {asking && (
                <ConfirmDialog
                    title="Lobby löschen?"
                    message={`Lobby ${asking.party_code} mit Spielern, Punkten und Quizmaster-Verlauf wird gelöscht.`}
                    confirmLabel="Löschen"
                    cancelLabel="Abbrechen"
                    onClose={() => setAsking(null)}
                    onConfirm={() => {
                        setAsking(null);
                        void deleteLobby(asking);
                    }}
                />
            )}
            <header className="broadcast-header">
                <Link className="broadcast-brand" href="/host">
                    <span className="broadcast-mark">Q</span>
                    <span>Spieleabend</span>
                </Link>
                <div className="host-identity">
                    <span>{hostEmail}</span>
                    <form action="/api/auth/sign-out" method="post">
                        <button className="icon-button" type="submit" title="Abmelden" aria-label="Abmelden">
                            <LogOut aria-hidden="true" />
                        </button>
                    </form>
                </div>
            </header>
            <div className="dashboard-grid">
                <section className="dashboard-stage host-home">
                    <h1>Deine Lobbys</h1>
                    <p>Eine Lobby anlegen, alle treten einmal bei, dann suchst du das Spiel aus.</p>
                    <button
                        className="broadcast-action new-lobby"
                        type="button"
                        onClick={() => void createLobby()}
                        disabled={createStatus === "creating"}
                    >
                        <CirclePlus aria-hidden="true" />
                        {createStatus === "creating" ? "Wird angelegt …" : "Neue Lobby"}
                    </button>
                    {(createStatus === "error" || message) && (
                        <p className="status-notice status-error" role="alert">
                            {message || "Die Lobby konnte nicht angelegt werden. Bitte noch einmal."}
                        </p>
                    )}
                    {parties.length === 0 ? (
                        <p className="host-empty">Noch keine Lobby.</p>
                    ) : (
                        <div className="party-list">
                            {parties.map((party, index) => {
                                const kind = games[party.party_id];
                                return (
                                    <div className="party-row" key={party.party_id}>
                                        <span className="party-index">{String(index + 1).padStart(2, "0")}</span>
                                        <div>
                                            <Link className="party-code-link" href={`/host/parties/${party.party_id}`}>
                                                Lobby {party.party_code}
                                            </Link>
                                            <span>
                                                {[
                                                    date.format(new Date(party.created_at)),
                                                    kind && GAME_NAMES[kind],
                                                    party.game_session_state === "finished" && "beendet",
                                                ]
                                                    .filter(Boolean)
                                                    .join(" · ")}
                                            </span>
                                        </div>
                                        <button
                                            className="icon-button"
                                            type="button"
                                            disabled={deleting === party.party_id}
                                            onClick={() => setAsking(party)}
                                            aria-label={`Lobby ${party.party_code} löschen`}
                                        >
                                            <Trash2 aria-hidden="true" />
                                        </button>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </section>
                <aside className="dashboard-rail">
                    <span className="rail-label">Verwalten</span>
                    <nav className="host-manage" aria-label="Verwalten">
                        <Link className="back-link" href="/host/duell/fragen">
                            Duell-Fragen
                        </Link>
                        {isContentAdmin && (
                            <Link className="back-link" href="/host/templates">
                                Quizmaster-Bilder
                            </Link>
                        )}
                        <Link className="back-link" href="/host/duell">
                            Frühere Duelle
                        </Link>
                        <Link className="back-link" href="/host/zeit">
                            Frühere Zeitauktionen
                        </Link>
                        <Link className="back-link" href="/host/abend">
                            Abendwertung
                        </Link>
                    </nav>
                </aside>
            </div>
        </main>
    );
}
