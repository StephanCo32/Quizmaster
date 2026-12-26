"use client";

import { MonitorUp, Pencil, UserRoundX } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DialogFrame } from "@/components/ui/dialog-frame";
import { QrCode } from "@/components/ui/join-qr";
import { formatTime, GRACE_MS, MAX_PLAYERS, type HostAction, type HostView } from "@/lib/zeit/game";
import { Clock } from "./clock";
import { useTicking, useTimeView } from "@/lib/realtime/use-time-view";
import { useStayAwake } from "@/lib/ui/use-stay-awake";

type Player = HostView["players"][number];
type Question = { title: string; message: string; label: string; action: HostAction };

// fromLobby: the Players came in through the Lobby, so there is no code to scan here.
export function ZeitHostControl(props: { gameId: string; title: string; initial: HostView; fromLobby: boolean }) {
    useStayAwake(() => undefined);
    const { gameId, title, initial, fromLobby } = props;
    const url = `/api/zeit/games/${gameId}`;
    const { view, request, serverNow } = useTimeView<HostView>({ gameId, url, initial });
    const game = view ?? initial;
    const [message, setMessage] = useState("");
    const [asking, setAsking] = useState<Question | null>(null);
    const [editing, setEditing] = useState<Player | null>(null);
    const [name, setName] = useState("");

    const act = useCallback(
        async (action: HostAction) => {
            try {
                await request(url, { method: "POST", body: JSON.stringify(action) });
                setMessage("");
            } catch (error) {
                setMessage((error as Error).message);
            }
        },
        [request, url],
    );

    const { current, history } = game;
    const now = useTicking(current !== null, serverNow);
    const round = history.length + (current || !game.finished ? 1 : 0);
    const last = history.at(-1);
    const lobby = !current && history.length === 0 && !game.finished;
    const nameOf = (id: string | null) => game.players.find((player) => player.id === id)?.name;

    // The server only notices passing time when somebody asks: at the start and when a pool runs out.
    useEffect(() => {
        if (!current) return;
        const moments = [
            GRACE_MS,
            ...game.players.filter((p) => current.holding.includes(p.id)).map((p) => p.remainingMs),
        ];
        const timers = moments.map((moment) =>
            window.setTimeout(
                () => void act({ type: "tick" }),
                Math.max(0, current.startsAt + moment - serverNow()) + 250,
            ),
        );
        return () => timers.forEach(window.clearTimeout);
    }, [current, game.players, act, serverNow]);

    return (
        <>
            <div className="duel-title-row">
                <h1>{title}</h1>
                <div className="duel-buttons">
                    <button
                        className="back-link"
                        type="button"
                        disabled={Boolean(current) || history.length === 0}
                        onClick={() =>
                            setAsking({
                                title: "Letzte Runde zurücknehmen?",
                                message: "Alle bekommen ihre Zeit zurück, der Rundensieg wird gestrichen.",
                                label: "Zurücknehmen",
                                action: { type: "undo", round: history.length },
                            })
                        }
                    >
                        Runde zurücknehmen
                    </button>
                    <button
                        className="back-link"
                        type="button"
                        disabled={game.finished || history.length === 0}
                        onClick={() =>
                            setAsking({
                                title: "Spiel beenden?",
                                message: "Die Anzeige zeigt dann, wer gewonnen hat.",
                                label: "Beenden",
                                action: { type: "finish" },
                            })
                        }
                    >
                        Spiel beenden
                    </button>
                    <a className="back-link" href={`/display/zeit/${gameId}`} target="_blank" rel="noreferrer">
                        <MonitorUp aria-hidden="true" /> Anzeige öffnen
                    </a>
                </div>
            </div>
            {message && (
                <p className="status-notice status-error" role="alert">
                    {message}
                </p>
            )}
            <div className="zeit-control">
                <section className="broadcast-panel duel-form zeit-round">
                    <span className="rail-label">
                        {game.finished ? "Spiel vorbei" : `Runde ${round} von ${game.rounds}`}
                    </span>
                    {current ? (
                        <>
                            <Clock startsAt={current.startsAt} now={now} className="zeit-host-clock" />
                            <p>
                                <strong>{current.holding.length}</strong> halten den Buzzer
                            </p>
                            <button className="back-link" type="button" onClick={() => void act({ type: "cancel" })}>
                                Runde abbrechen
                            </button>
                        </>
                    ) : (
                        <>
                            {game.voided && <p>Niemand hat gedrückt. Die Runde zählt nicht.</p>}
                            {!game.voided && last && (
                                <p className="zeit-last">
                                    Runde {history.length}: <strong>{nameOf(last.winnerId) ?? "kein Sieger"}</strong> (
                                    {formatTime(Math.max(...Object.values(last.times)))})
                                </p>
                            )}
                            {game.finished ? (
                                history.length < game.rounds && (
                                    <button
                                        className="back-link"
                                        type="button"
                                        onClick={() => void act({ type: "resume" })}
                                    >
                                        Weiterspielen
                                    </button>
                                )
                            ) : (
                                <button
                                    className="broadcast-action zeit-start"
                                    type="button"
                                    disabled={game.players.length === 0}
                                    onClick={() => void act({ type: "start", round })}
                                >
                                    Runde {round} starten
                                </button>
                            )}
                            {lobby && !fromLobby && (
                                <QrCode
                                    path={`/zeit/${gameId}`}
                                    label="QR-Code zum Mitspielen"
                                    caption="Mit dem Handy scannen"
                                />
                            )}
                        </>
                    )}
                    <label className="duel-check">
                        <input
                            type="checkbox"
                            checked={game.showWinner}
                            onChange={(event) =>
                                void act({ type: "settings", rounds: game.rounds, showWinner: event.target.checked })
                            }
                        />
                        Rundensieger auf der Anzeige zeigen
                    </label>
                </section>
                <section className="broadcast-panel duel-form">
                    <h2>
                        Spieler ({game.players.length}/{MAX_PLAYERS})
                    </h2>
                    <table className="zeit-table">
                        <thead>
                            <tr>
                                <th>Name</th>
                                <th>Restzeit</th>
                                <th>Runden</th>
                                <th>Buzzer</th>
                                <th />
                            </tr>
                        </thead>
                        <tbody>
                            {game.players.map((player) => {
                                const holding = current?.holding.includes(player.id);
                                const released = current && player.id in current.times;
                                return (
                                    <tr key={player.id} className={holding ? "zeit-holding" : undefined}>
                                        <th scope="row">{player.name}</th>
                                        <td>{formatTime(player.remainingMs)}</td>
                                        <td>{player.wins}</td>
                                        <td>
                                            {holding
                                                ? "hält"
                                                : released
                                                  ? `losgelassen (${formatTime(current.times[player.id])})`
                                                  : player.connected
                                                    ? "–"
                                                    : "noch nicht da"}
                                        </td>
                                        <td>
                                            {holding && (
                                                <button
                                                    className="back-link"
                                                    type="button"
                                                    onClick={() =>
                                                        void act({ type: "release-player", playerId: player.id })
                                                    }
                                                >
                                                    Loslassen
                                                </button>
                                            )}
                                            <button
                                                className="icon-button"
                                                type="button"
                                                aria-label={`Ändern: ${player.name}`}
                                                onClick={() => setEditing(player)}
                                            >
                                                <Pencil aria-hidden="true" />
                                            </button>
                                            <button
                                                className="icon-button"
                                                type="button"
                                                aria-label={`Entfernen: ${player.name}`}
                                                onClick={() =>
                                                    setAsking({
                                                        title: `${player.name} entfernen?`,
                                                        message: "Zeit und Rundensiege dieses Spielers gehen verloren.",
                                                        label: "Entfernen",
                                                        action: { type: "remove", playerId: player.id },
                                                    })
                                                }
                                            >
                                                <UserRoundX aria-hidden="true" />
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                    {game.players.length < MAX_PLAYERS && (
                        <form
                            className="zeit-add"
                            onSubmit={(event) => {
                                event.preventDefault();
                                void act({ type: "add", name });
                                setName("");
                            }}
                        >
                            <input
                                required
                                maxLength={20}
                                aria-label="Name"
                                placeholder="Name von Hand hinzufügen"
                                value={name}
                                onChange={(event) => setName(event.target.value)}
                            />
                            <button className="back-link" type="submit">
                                Hinzufügen
                            </button>
                        </form>
                    )}
                </section>
            </div>
            {editing && (
                <EditPlayer
                    player={editing}
                    onClose={() => setEditing(null)}
                    onSave={(remainingMs, wins) => {
                        void act({ type: "adjust", playerId: editing.id, remainingMs, wins });
                        setEditing(null);
                    }}
                />
            )}
            {asking && (
                <ConfirmDialog
                    title={asking.title}
                    message={asking.message}
                    confirmLabel={asking.label}
                    cancelLabel="Abbrechen"
                    onClose={() => setAsking(null)}
                    onConfirm={() => {
                        void act(asking.action);
                        setAsking(null);
                    }}
                />
            )}
        </>
    );
}

function EditPlayer({
    player,
    onClose,
    onSave,
}: {
    player: Player;
    onClose: () => void;
    onSave: (remainingMs: number, wins: number) => void;
}) {
    const [seconds, setSeconds] = useState(String(Math.round(player.remainingMs / 1000)));
    const [wins, setWins] = useState(String(player.wins));
    return (
        <DialogFrame title={`${player.name} ändern`} onClose={onClose}>
            <form
                className="duel-form"
                onSubmit={(event) => {
                    event.preventDefault();
                    onSave(Number(seconds) * 1000, Number(wins));
                }}
            >
                <label>
                    Restzeit in Sekunden
                    <input
                        required
                        type="number"
                        min={0}
                        max={36000}
                        value={seconds}
                        onChange={(e) => setSeconds(e.target.value)}
                    />
                </label>
                <label>
                    Gewonnene Runden
                    <input
                        required
                        type="number"
                        min={0}
                        max={1000}
                        value={wins}
                        onChange={(e) => setWins(e.target.value)}
                    />
                </label>
                <div className="dialog-actions">
                    <button className="back-link" type="button" onClick={onClose}>
                        Abbrechen
                    </button>
                    <button className="broadcast-action" type="submit">
                        Speichern
                    </button>
                </div>
            </form>
        </DialogFrame>
    );
}
