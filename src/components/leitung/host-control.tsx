"use client";

import { MonitorUp, Pencil, UserRoundCheck, UserRoundX } from "lucide-react";
import { useCallback, useState } from "react";
import { useTicking, useTimeView } from "@/components/zeit/use-time-view";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DialogFrame } from "@/components/ui/dialog-frame";
import { MAX_PLAYERS, timeLeft, type HostAction, type HostView, type Settings } from "@/lib/leitung/game";
import { useStayAwake } from "@/lib/ui/use-stay-awake";
import type { CallTopicRow } from "@/lib/supabase/database.types";
import { useConnect } from "./use-connect";

type Player = HostView["players"][number];
type Question = { title: string; message: string; label: string; action: HostAction };

export function CallHostControl(props: { gameId: string; initial: HostView; topics: CallTopicRow[] }) {
    useStayAwake(() => undefined);
    const { gameId, initial, topics } = props;
    const url = `/api/leitung/games/${gameId}`;
    const { view, request, refetch, serverNow } = useTimeView<HostView>({ gameId, url, initial });
    const game = view ?? initial;
    const { round, players, finished } = game;
    const [message, setMessage] = useState("");
    const [asking, setAsking] = useState<Question | null>(null);
    const [editing, setEditing] = useState<Player | null>(null);
    const [topicId, setTopicId] = useState("");
    useConnect(round?.connectAt ?? null, refetch, serverNow);
    const now = useTicking(round?.runningSince != null, serverNow);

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

    const nameOf = (id: string | null) => players.find((player) => player.id === id)?.name;
    const active = Boolean(round && !round.over && !finished);
    const next = game.roundsPlayed + 1;
    const seconds = round ? Math.ceil(timeLeft(round, now || game.serverNow) / 1000) : 0;
    const caller = active ? nameOf(round!.line) : undefined;

    const start = (
        <div className="hl-start">
            <label>
                Thema
                <select value={topicId} onChange={(event) => setTopicId(event.target.value)}>
                    <option value="">Zufällig</option>
                    {topics.map((topic) => (
                        <option key={topic.id} value={topic.id}>
                            {topic.title}
                        </option>
                    ))}
                </select>
            </label>
            <button
                className="broadcast-action"
                type="button"
                disabled={players.length === 0}
                onClick={() => {
                    void act({ type: "start", round: next, topicId: topicId || undefined });
                    setTopicId("");
                }}
            >
                Thema {next} starten
            </button>
        </div>
    );

    return (
        <>
            <div className="duel-title-row">
                <h1>Heiße Leitung</h1>
                <div className="duel-buttons">
                    <button
                        className="back-link"
                        type="button"
                        disabled={finished || game.roundsPlayed === 0}
                        onClick={() =>
                            setAsking({
                                title: "Sendung beenden?",
                                message: "Die Anzeige zeigt dann, wer gewonnen hat.",
                                label: "Beenden",
                                action: { type: "finish" },
                            })
                        }
                    >
                        Sendung beenden
                    </button>
                    <a className="back-link" href={`/display/leitung/${gameId}`} target="_blank" rel="noreferrer">
                        <MonitorUp aria-hidden="true" /> Anzeige öffnen
                    </a>
                </div>
            </div>
            {message && (
                <p className="status-notice status-error" role="alert">
                    {message}
                </p>
            )}
            <div className="hl-control">
                <section className="broadcast-panel duel-form">
                    {finished ? (
                        <>
                            <span className="rail-label">Sendung beendet</span>
                            <button className="back-link" type="button" onClick={() => void act({ type: "resume" })}>
                                Weiterspielen
                            </button>
                        </>
                    ) : !round ? (
                        start
                    ) : (
                        <>
                            {round.over ? (
                                <>
                                    <span className="rail-label">Thema {round.number} ist aufgelöst</span>
                                    {start}
                                </>
                            ) : (
                                <div className="hl-line" role="status">
                                    <span>
                                        {caller ? (
                                            <>
                                                In der Leitung: <strong>{caller}</strong>
                                            </>
                                        ) : round.paused ? (
                                            "Pause"
                                        ) : round.connectAt !== null ? (
                                            "Es klingelt …"
                                        ) : seconds === 0 ? (
                                            "Zeit ist um"
                                        ) : (
                                            "Die Leitung ist frei"
                                        )}
                                    </span>
                                    <span className="hl-seconds">{seconds} s</span>
                                    {caller && (
                                        <span className="duel-buttons">
                                            <button
                                                className="back-link hl-no"
                                                type="button"
                                                onClick={() => void act({ type: "wrong", call: round.lineNo })}
                                            >
                                                Falsch
                                            </button>
                                            <button
                                                className="back-link"
                                                type="button"
                                                onClick={() => void act({ type: "hang-up", call: round.lineNo })}
                                            >
                                                Auflegen ohne Sperre
                                            </button>
                                        </span>
                                    )}
                                </div>
                            )}
                            <h2>{round.topic}</h2>
                            {round.source && <p className="hl-source">{round.source}</p>}
                            <ol className="hl-terms">
                                {round.terms.map((term, i) => (
                                    <li key={i} className={term.open ? "open" : undefined}>
                                        <span>{term.text}</span>
                                        <span>
                                            {term.open ? (
                                                <>
                                                    <small>{nameOf(term.winnerId) ?? "aufgedeckt"}</small>
                                                    <button
                                                        className="back-link"
                                                        type="button"
                                                        onClick={() => void act({ type: "cover", index: i })}
                                                    >
                                                        Zurück
                                                    </button>
                                                </>
                                            ) : caller ? (
                                                <button
                                                    className="broadcast-action"
                                                    type="button"
                                                    onClick={() =>
                                                        void act({ type: "right", index: i, call: round.lineNo })
                                                    }
                                                >
                                                    {term.value} € an {caller}
                                                </button>
                                            ) : (
                                                <>
                                                    <small>{term.value} €</small>
                                                    <button
                                                        className="back-link"
                                                        type="button"
                                                        onClick={() => void act({ type: "open", index: i })}
                                                    >
                                                        Aufdecken
                                                    </button>
                                                </>
                                            )}
                                        </span>
                                    </li>
                                ))}
                            </ol>
                            {active && (
                                <div className="duel-buttons">
                                    <button
                                        className="back-link"
                                        type="button"
                                        onClick={() => void act({ type: "pause", paused: !round.paused })}
                                    >
                                        {round.paused ? "Weiter" : "Pause"}
                                    </button>
                                    <button
                                        className="back-link"
                                        type="button"
                                        onClick={() => void act({ type: "more-time" })}
                                    >
                                        Neue Zeit
                                    </button>
                                    <button
                                        className="back-link"
                                        type="button"
                                        onClick={() =>
                                            setAsking({
                                                title: "Alles aufdecken?",
                                                message: "Das Thema ist dann vorbei.",
                                                label: "Aufdecken",
                                                action: { type: "end-round" },
                                            })
                                        }
                                    >
                                        Alle aufdecken
                                    </button>
                                    <button
                                        className="back-link"
                                        type="button"
                                        onClick={() =>
                                            setAsking({
                                                title: "Thema abbrechen?",
                                                message: "Das Geld aus diesem Thema wird wieder abgezogen.",
                                                label: "Abbrechen und abziehen",
                                                action: { type: "cancel-round" },
                                            })
                                        }
                                    >
                                        Thema abbrechen
                                    </button>
                                </div>
                            )}
                        </>
                    )}
                </section>
                <section className="broadcast-panel duel-form">
                    <h2>
                        Spieler ({players.length}/{MAX_PLAYERS})
                    </h2>
                    <table className="hl-players">
                        <tbody>
                            {players.map((player) => (
                                <tr key={player.id} className={player.out ? "out" : undefined}>
                                    <th scope="row">{player.name}</th>
                                    <td>{player.money} €</td>
                                    <td>
                                        <button
                                            className="icon-button"
                                            type="button"
                                            aria-label={`Geld ändern: ${player.name}`}
                                            onClick={() => setEditing(player)}
                                        >
                                            <Pencil aria-hidden="true" />
                                        </button>
                                        <button
                                            className="icon-button"
                                            type="button"
                                            aria-label={`${player.out ? "Wieder reinholen" : "Rausnehmen"}: ${player.name}`}
                                            title={player.out ? "Wieder reinholen" : "Rausnehmen"}
                                            onClick={() =>
                                                void act({ type: "set-out", playerId: player.id, out: !player.out })
                                            }
                                        >
                                            {player.out ? (
                                                <UserRoundCheck aria-hidden="true" />
                                            ) : (
                                                <UserRoundX aria-hidden="true" />
                                            )}
                                        </button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    <SettingsForm
                        key={JSON.stringify(game.settings)}
                        settings={game.settings}
                        onSave={(settings) => void act({ type: "settings", settings })}
                    />
                </section>
            </div>
            {editing && (
                <EditMoney
                    player={editing}
                    onClose={() => setEditing(null)}
                    onSave={(money) => {
                        void act({ type: "adjust", playerId: editing.id, money });
                        setEditing(null);
                    }}
                />
            )}
            {asking && (
                <ConfirmDialog
                    title={asking.title}
                    message={asking.message}
                    confirmLabel={asking.label}
                    cancelLabel="Zurück"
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

function SettingsForm({ settings, onSave }: { settings: Settings; onSave: (settings: Settings) => void }) {
    const [seconds, setSeconds] = useState(String(settings.seconds));
    const [values, setValues] = useState(settings.values.join(", "));
    const [repeat, setRepeat] = useState(settings.repeat);
    return (
        <details className="hl-settings">
            <summary>Einstellungen</summary>
            <form
                className="duel-form"
                onSubmit={(event) => {
                    event.preventDefault();
                    const list = values
                        .split(/[^0-9]+/)
                        .filter(Boolean)
                        .map(Number);
                    onSave({ seconds: Number(seconds), values: list.slice(0, 8), repeat });
                }}
            >
                <label>
                    Sekunden pro Thema
                    <input
                        required
                        type="number"
                        min={10}
                        max={600}
                        value={seconds}
                        onChange={(event) => setSeconds(event.target.value)}
                    />
                </label>
                <label>
                    Geldwerte von oben nach unten (ab dem nächsten Thema)
                    <input required value={values} onChange={(event) => setValues(event.target.value)} />
                </label>
                <label className="duel-check">
                    <input type="checkbox" checked={repeat} onChange={(event) => setRepeat(event.target.checked)} />
                    Schon gespielte Themen dürfen wiederkommen
                </label>
                <button className="back-link" type="submit">
                    Speichern
                </button>
            </form>
        </details>
    );
}

function EditMoney(props: { player: Player; onClose: () => void; onSave: (money: number) => void }) {
    const [money, setMoney] = useState(String(props.player.money));
    return (
        <DialogFrame title={`${props.player.name} ändern`} onClose={props.onClose}>
            <form
                className="duel-form"
                onSubmit={(event) => {
                    event.preventDefault();
                    props.onSave(Number(money));
                }}
            >
                <label>
                    Geld in €
                    <input
                        required
                        type="number"
                        min={0}
                        max={10_000_000}
                        value={money}
                        onChange={(event) => setMoney(event.target.value)}
                    />
                </label>
                <div className="dialog-actions">
                    <button className="back-link" type="button" onClick={props.onClose}>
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
