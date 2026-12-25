"use client";

import { Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { send } from "@/lib/ui/send";
import { DEFAULT_MINUTES, DEFAULT_ROUNDS } from "@/lib/zeit/game";

type Game = { id: string; title: string; summary: string };

export function ZeitGameList({ initialGames }: { initialGames: Game[] }) {
    const router = useRouter();
    const [games, setGames] = useState(initialGames);
    const [title, setTitle] = useState("Spieleabend");
    const [rounds, setRounds] = useState(String(DEFAULT_ROUNDS));
    const [minutes, setMinutes] = useState(String(DEFAULT_MINUTES));
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState("");
    const [deleting, setDeleting] = useState<Game | null>(null);

    async function create(event: React.FormEvent) {
        event.preventDefault();
        setBusy(true);
        const response = await send("/api/zeit/games", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ title, rounds: Number(rounds), minutes: Number(minutes) }),
        });
        if (response.ok) return router.push(`/host/zeit/${(await response.json()).gameId}`);
        setMessage("Das Spiel konnte nicht angelegt werden. Bitte noch einmal.");
        setBusy(false);
    }

    async function remove(game: Game) {
        const response = await send(`/api/zeit/games/${game.id}`, { method: "DELETE" });
        if (response.ok) setGames((current) => current.filter((item) => item.id !== game.id));
        else setMessage("Löschen fehlgeschlagen.");
    }

    return (
        <div className="duel-columns">
            <form className="broadcast-panel duel-form" onSubmit={create}>
                <h2>Neues Spiel</h2>
                <p>
                    Alle haben gleich viel Zeit. Wer in einer Runde den Buzzer am längsten hält, gewinnt sie; jede und
                    jeder bezahlt die eigene gehaltene Zeit.
                </p>
                <label>
                    Titel
                    <input required maxLength={80} value={title} onChange={(event) => setTitle(event.target.value)} />
                </label>
                <div className="duel-form-row">
                    <label>
                        Runden
                        <input
                            required
                            type="number"
                            min={1}
                            max={100}
                            value={rounds}
                            onChange={(event) => setRounds(event.target.value)}
                        />
                    </label>
                    <label>
                        Minuten pro Spieler
                        <input
                            required
                            type="number"
                            min={1}
                            max={120}
                            value={minutes}
                            onChange={(event) => setMinutes(event.target.value)}
                        />
                    </label>
                </div>
                {message && (
                    <p className="status-notice status-error" role="alert">
                        {message}
                    </p>
                )}
                <button className="broadcast-action" type="submit" disabled={busy}>
                    Spiel anlegen
                </button>
            </form>
            <section className="broadcast-panel duel-form">
                <h2>Deine Spiele</h2>
                {games.length === 0 && <p>Noch kein Spiel.</p>}
                <ul className="duel-list">
                    {games.map((game) => (
                        <li key={game.id}>
                            <div>
                                <strong>{game.title}</strong>
                                <span>{game.summary}</span>
                            </div>
                            <Link className="broadcast-action" href={`/host/zeit/${game.id}`}>
                                Steuern
                            </Link>
                            <button
                                className="icon-button"
                                type="button"
                                aria-label={`Löschen: ${game.title}`}
                                onClick={() => setDeleting(game)}
                            >
                                <Trash2 aria-hidden="true" />
                            </button>
                        </li>
                    ))}
                </ul>
            </section>
            {deleting && (
                <ConfirmDialog
                    title="Spiel löschen?"
                    message={`${deleting.title}: ${deleting.summary}`}
                    confirmLabel="Löschen"
                    cancelLabel="Abbrechen"
                    onClose={() => setDeleting(null)}
                    onConfirm={() => {
                        void remove(deleting);
                        setDeleting(null);
                    }}
                />
            )}
        </div>
    );
}
