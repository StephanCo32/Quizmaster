"use client";

import { MonitorUp } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { BREAK_CHOICES, type WallView } from "@/lib/wall/game";
import { Board, clockText, headline, Standing } from "./board";
import { useWall } from "./use-wall";

// The game runs by itself on the phones; this page is for watching and for getting it unstuck.
export function WallHostControl(props: { gameId: string; initial: WallView; nav?: React.ReactNode }) {
    const { gameId, initial, nav } = props;
    const { view, left, send, message } = useWall({ gameId, url: `/api/wall/games/${gameId}`, initial });
    const host = view ?? initial;
    const game = host.game;
    const [asking, setAsking] = useState(false);
    const running = game && game.phase !== "over";

    return (
        <main className="broadcast-shell duel-admin wall-admin" lang="de">
            <header className="broadcast-header">
                <span className="broadcast-brand">
                    <span className="broadcast-mark">▦</span>
                    <span>Wall Go</span>
                </span>
                <nav className="duel-nav">
                    {nav}
                    <a className="back-link" href={`/display/wall/${gameId}`} target="_blank" rel="noreferrer">
                        <MonitorUp aria-hidden="true" /> Anzeige öffnen
                    </a>
                    <Link className="back-link" href="/host">
                        Lobbys
                    </Link>
                </nav>
            </header>
            <div className="duel-admin-body">
                {message && (
                    <p className="status-notice status-error" role="alert">
                        {message}
                    </p>
                )}
                {game && (
                    <div className="wall-control">
                        <section className="broadcast-panel duel-form">
                            <h2 role="status">
                                {headline(host)}
                                {left !== null && ` · ${clockText(left)}`}
                            </h2>
                            <p>Du musst nichts tun: Alle spielen auf ihren Handys.</p>
                            <div className="duel-buttons">
                                {running ? (
                                    <>
                                        <button
                                            className="back-link"
                                            type="button"
                                            onClick={() => void send({ type: "skip", turn: game.turn.number })}
                                        >
                                            Zug überspringen
                                        </button>
                                        <button
                                            className="back-link"
                                            type="button"
                                            onClick={() =>
                                                void send({ type: "pause", paused: game.turn.pausedLeft === null })
                                            }
                                        >
                                            {game.turn.pausedLeft === null ? "Pause" : "Weiter"}
                                        </button>
                                        <button className="back-link" type="button" onClick={() => setAsking(true)}>
                                            Spiel abbrechen
                                        </button>
                                    </>
                                ) : (
                                    <button
                                        className="broadcast-action"
                                        type="button"
                                        onClick={() => void send({ type: "new", game: host.games })}
                                    >
                                        Neues Spiel
                                    </button>
                                )}
                            </div>
                            <Standing view={host} />
                            <label>
                                Sekunden pro Zug (0 = ohne Uhr)
                                <input
                                    key={host.settings.seconds}
                                    type="number"
                                    min={0}
                                    max={600}
                                    defaultValue={host.settings.seconds}
                                    onBlur={(event) => {
                                        const seconds = Math.round(Number(event.target.value));
                                        if (seconds !== host.settings.seconds && seconds >= 0 && seconds <= 600)
                                            void send({ type: "settings", seconds });
                                    }}
                                />
                            </label>
                            <label>
                                Mauer einreißen (ab dem nächsten Spiel)
                                <select
                                    value={host.settings.breaks}
                                    onChange={(event) =>
                                        void send({
                                            type: "settings",
                                            breaks: BREAK_CHOICES.find((c) => String(c.value) === event.target.value)!
                                                .value,
                                        })
                                    }
                                >
                                    {BREAK_CHOICES.map((choice) => (
                                        <option key={choice.value} value={choice.value}>
                                            {choice.label}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <ul className="wall-people" aria-label="Alle aus der Lobby">
                                {host.players.map((player) => (
                                    <li key={player.id}>
                                        <span>
                                            {player.name}
                                            {player.out
                                                ? " (raus)"
                                                : !game.seats.includes(player.id)
                                                  ? " (schaut zu)"
                                                  : ""}
                                        </span>
                                        <button
                                            className="back-link"
                                            type="button"
                                            aria-label={`${player.out ? "Wieder rein" : "Raus"}: ${player.name}`}
                                            onClick={() =>
                                                void send({ type: "set-out", playerId: player.id, out: !player.out })
                                            }
                                        >
                                            {player.out ? "Wieder rein" : "Raus"}
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        </section>
                        <Board view={host} />
                    </div>
                )}
            </div>
            {asking && (
                <ConfirmDialog
                    title="Spiel abbrechen?"
                    message="Dieses Spiel zählt dann nicht."
                    confirmLabel="Abbrechen"
                    cancelLabel="Zurück"
                    onClose={() => setAsking(false)}
                    onConfirm={() => {
                        void send({ type: "finish" });
                        setAsking(false);
                    }}
                />
            )}
        </main>
    );
}
