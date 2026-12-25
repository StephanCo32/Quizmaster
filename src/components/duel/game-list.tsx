"use client";

import Link from "next/link";
import { Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DEFAULT_CHIPS, repeatedName } from "@/lib/duel/game";
import { duelRequest } from "./request";
import { CategoryChoice, ChipValues, RepeatChoice } from "./settings";

type Game = { id: string; title: string; summary: string };

export function GameList({
    initialGames,
    questionCount,
    lastNames,
    categoryNames,
    lastChips,
}: {
    initialGames: Game[];
    questionCount: number;
    lastNames: string;
    categoryNames: string[];
    lastChips?: number[];
}) {
    const [categories, setCategories] = useState<string[] | undefined>(undefined);
    const [chips, setChips] = useState(lastChips ?? DEFAULT_CHIPS);
    const [repeat, setRepeat] = useState(false);
    const router = useRouter();
    const [games, setGames] = useState(initialGames);
    const [title, setTitle] = useState("Spieleabend");
    // The same friends usually play again.
    const [names, setNames] = useState(lastNames);
    const [startMoney, setStartMoney] = useState("1000");
    const [message, setMessage] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [deleting, setDeleting] = useState<Game | null>(null);
    const players = names
        .split(/[\n,]/)
        .map((name) => name.trim())
        .filter(Boolean);

    async function create(event: React.FormEvent) {
        event.preventDefault();
        if (players.length < 2 || players.length > 8) return setMessage("Bitte 2 bis 8 Namen eintragen.");
        const twice = repeatedName(players);
        if (twice) return setMessage(`„${twice}“ steht zweimal da. Jeder Name darf nur einmal vorkommen.`);
        setBusy(true);
        setMessage(null);
        try {
            const { gameId } = await duelRequest<{ gameId: string }>("/api/duel/games", "POST", {
                title,
                names: players,
                startMoney: Number(startMoney),
                categories,
                chips,
                repeat,
            });
            router.push(`/host/duell/${gameId}`);
        } catch (error) {
            setMessage((error as Error).message);
            setBusy(false);
        }
    }

    async function remove(game: Game) {
        try {
            await duelRequest(`/api/duel/games/${game.id}`, "DELETE");
            setGames((current) => current.filter((item) => item.id !== game.id));
        } catch (error) {
            setMessage((error as Error).message);
        }
    }

    return (
        <div className="duel-columns">
            <form className="broadcast-panel duel-form" onSubmit={create}>
                <h2>Neues Spiel</h2>
                {questionCount === 0 && (
                    <p>
                        Du hast noch keine Fragen. <Link href="/host/duell/fragen">Zur Fragen-Bibliothek</Link>
                    </p>
                )}
                <label>
                    Titel
                    <input required maxLength={80} value={title} onChange={(event) => setTitle(event.target.value)} />
                </label>
                <label>
                    Spieler (ein Name pro Zeile)
                    <textarea required rows={6} value={names} onChange={(event) => setNames(event.target.value)} />
                </label>
                <label>
                    Startgeld in €
                    <input
                        required
                        type="number"
                        min={1}
                        max={1000000}
                        value={startMoney}
                        onChange={(event) => setStartMoney(event.target.value)}
                    />
                </label>
                <CategoryChoice names={categoryNames} selected={categories} onChange={setCategories} />
                <ChipValues values={chips} onChange={setChips} />
                <RepeatChoice repeat={repeat} onChange={setRepeat} />
                {message && (
                    <p className="status-notice status-error" role="alert">
                        {message}
                    </p>
                )}
                <button className="broadcast-action" type="submit" disabled={busy}>
                    Spiel starten ({players.length} Spieler)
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
                            <Link className="broadcast-action" href={`/host/duell/${game.id}`}>
                                Steuern
                            </Link>
                            <a
                                className="back-link"
                                href={`/display/duell/${game.id}`}
                                target="_blank"
                                rel="noreferrer"
                            >
                                Anzeige
                            </a>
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
