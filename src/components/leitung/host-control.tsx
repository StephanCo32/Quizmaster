"use client";

import { MonitorUp } from "lucide-react";
import { useCallback, useState } from "react";
import { useTimeView } from "@/lib/realtime/use-time-view";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import type { HostAction, HostView } from "@/lib/leitung/game";
import { useRefetchAt } from "@/lib/realtime/use-refetch-at";
import { useStayAwake } from "@/lib/ui/use-stay-awake";
import type { CallTopicRow } from "@/lib/supabase/database.types";
import { PlayersPanel } from "./players-panel";
import { WordList } from "./word-list";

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
    const [topicId, setTopicId] = useState("");
    useRefetchAt(round?.connectAt ?? null, refetch, serverNow);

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
    const covered = round?.terms.filter((term) => !term.open).length ?? 0;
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
                    const action: HostAction = { type: "start", round: next, topicId: topicId || undefined };
                    if (active && covered > 0)
                        setAsking({
                            title: "Nächstes Thema?",
                            message: "Die noch verdeckten Begriffe werden nicht mehr gezeigt.",
                            label: "Starten",
                            action,
                        });
                    else void act(action);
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
                                        ) : (
                                            "Die Leitung ist frei"
                                        )}
                                    </span>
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
                            <WordList
                                terms={round.terms}
                                call={round.lineNo}
                                caller={caller}
                                nameOf={nameOf}
                                act={act}
                            />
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
                <PlayersPanel players={players} settings={game.settings} act={act} start={active ? start : null} />
            </div>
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
