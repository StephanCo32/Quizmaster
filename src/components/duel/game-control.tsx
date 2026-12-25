"use client";

import { Flag, MonitorUp, Timer, Undo2 } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import {
    applyDuelAction,
    DEFAULT_CHIPS,
    type DuelAction,
    type DuelPlayer,
    type DuelState,
    type RoundQuestion,
} from "@/lib/duel/game";
import type { DuelQuestionRow } from "@/lib/supabase/database.types";
import { useCountdown } from "@/lib/ui/use-countdown";
import { useStayAwake } from "@/lib/ui/use-stay-awake";
import { MoneyBoard } from "./money-board";
import { duelRequest } from "./request";
import { Explanation } from "./explanation";
import { GameSettings } from "./settings";

type Game = { id: string; title: string; state: DuelState; revision: number };

const TIMERS = [30, 60, 90];

const pickRandom = <T,>(items: T[]) => items[Math.floor(Math.random() * items.length)];

// Keeps trying while the network is gone. Sending again is safe: the server knows a change it saved.
async function whenOnline<T>(request: () => Promise<T>, setOffline: (offline: boolean) => void) {
    for (;;) {
        try {
            const result = await request();
            setOffline(false);
            return result;
        } catch (failure) {
            // fetch throws a TypeError only when no answer arrived at all.
            if (!(failure instanceof TypeError)) {
                setOffline(false);
                throw failure;
            }
            setOffline(true);
            await new Promise((resolve) => setTimeout(resolve, 2000));
        }
    }
}

// Taps show at once and are saved one after another, so fast betting never waits for the server.
function useDuelGame(initialGame: Game, questions: DuelQuestionRow[]) {
    const [game, setGame] = useState(initialGame);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [offline, setOffline] = useState(false);
    const confirmed = useRef(initialGame);
    const shown = useRef(initialGame);
    const queue = useRef<{ action: DuelAction; commandId: string }[]>([]);

    function show(next: Game) {
        shown.current = next;
        setGame(next);
    }

    async function save() {
        setSaving(true);
        const url = `/api/duel/games/${initialGame.id}`;
        try {
            while (queue.current.length > 0) {
                const result = await whenOnline(
                    () =>
                        duelRequest<{ game: Game }>(url, "POST", {
                            expectedRevision: confirmed.current.revision,
                            ...queue.current[0],
                        }),
                    setOffline,
                );
                confirmed.current = result.game;
                queue.current.shift();
            }
            show(confirmed.current);
        } catch (failure) {
            // Drop what is still waiting: it was tapped on a state that no longer holds.
            const latest = await duelRequest<{ game: Game }>(url, "GET").catch(() => null);
            if (latest) confirmed.current = latest.game;
            queue.current = [];
            show(confirmed.current);
            setError((failure as Error).message);
        } finally {
            setSaving(false);
        }
    }

    function act(action: DuelAction) {
        setError(null);
        const found =
            action.type === "select-question"
                ? questions.find((question) => question.id === action.questionId)
                : undefined;
        const question: RoundQuestion | undefined = found && {
            questionId: found.id,
            prompt: found.prompt,
            answer: found.answer,
            unit: found.unit,
            hints: found.hints,
            category: found.category,
        };
        try {
            show({ ...shown.current, state: applyDuelAction(shown.current.state, action, question) });
        } catch (failure) {
            setError((failure as Error).message);
            return;
        }
        queue.current.push({ action, commandId: crypto.randomUUID() });
        if (queue.current.length === 1) void save();
    }

    return { game, saving, offline, error, setError, act };
}

export function GameControl({
    initialGame,
    questions,
    categoryNames,
}: {
    initialGame: Game;
    questions: DuelQuestionRow[];
    categoryNames: string[];
}) {
    const { game, saving, offline, error, setError, act } = useDuelGame(initialGame, questions);
    const [filter, setFilter] = useState("");
    useStayAwake(() => undefined);
    const { state } = game;
    const { round, pot } = state;
    const secondsLeft = useCountdown(round?.timerEndsAt ?? null, null, () => undefined);

    function correctMoney(player: DuelPlayer) {
        const input = window.prompt(`Neuer Kontostand für ${player.name} (ohne Einsatz):`, String(player.money));
        if (input === null) return;
        const money = Number(input.trim());
        if (!input.trim() || !Number.isInteger(money) || money < 0)
            return setError("Bitte eine ganze Zahl ab 0 eingeben.");
        act({ type: "set-money", playerId: player.id, money });
    }

    const needle = filter.trim().toLowerCase();
    const matching = questions.filter(
        (question) => !needle || `${question.prompt} ${question.category}`.toLowerCase().includes(needle),
    );
    const isUsed = (question: DuelQuestionRow) =>
        state.usedQuestionIds.includes(question.id) || Boolean(question.played_at);
    const isOpen = (question: DuelQuestionRow) =>
        !state.usedQuestionIds.includes(question.id) && (state.repeat || !question.played_at);
    const unused = matching.filter(isOpen);
    const used = matching.filter((question) => !isOpen(question));

    const inGame = (category: string) => !state.categories || state.categories.includes(category);
    const open = questions.filter((question) => isOpen(question) && (!state.categories || inGame(question.category)));
    const drawable = categoryNames
        .filter(inGame)
        .map((name) => ({ name, questions: open.filter((question) => question.category === name) }));
    const segments = drawable.filter((entry) => entry.questions.length > 0).map((entry) => entry.name);

    function draw(category: string, wheel?: string[]) {
        const pool = open.filter((question) => question.category === category);
        act({ type: "select-question", questionId: pickRandom(pool).id, wheel });
    }

    const explained = questions.find((question) => question.id === round?.questionId);

    const picker = (
        <div className="broadcast-panel duel-form">
            <div className="duel-title-row">
                <h2>Frage auswählen ({unused.length} offen)</h2>
                <button
                    className="back-link"
                    type="button"
                    disabled={pot > 0 || open.length === 0}
                    onClick={() => act({ type: "select-question", questionId: pickRandom(open).id })}
                >
                    Zufällige Frage
                </button>
            </div>
            {pot > 0 && <p>Erst den Topf verteilen oder zurückgeben.</p>}
            {open.length === 0 && questions.some((question) => question.played_at) && (
                <p>
                    Alle passenden Fragen waren schon dran. Unter „Kategorien, Chips und alte Fragen“ kannst du
                    Wiederholungen erlauben.
                </p>
            )}
            {drawable.length > 0 && (
                <div className="duel-categories">
                    <p>Frag den Spieler: Kategorie selbst wählen oder das Glücksrad?</p>
                    <button
                        className="broadcast-action"
                        type="button"
                        disabled={pot > 0 || segments.length === 0}
                        onClick={() => draw(pickRandom(segments), segments)}
                    >
                        Glücksrad drehen
                    </button>
                    <div className="duel-buttons" role="group" aria-label="Kategorie wählen">
                        {drawable.map((entry) => (
                            <button
                                className="back-link"
                                type="button"
                                key={entry.name}
                                disabled={pot > 0 || entry.questions.length === 0}
                                onClick={() => draw(entry.name)}
                            >
                                {entry.name} <small>{entry.questions.length}</small>
                            </button>
                        ))}
                    </div>
                </div>
            )}
            <input
                aria-label="Fragen suchen"
                placeholder="Suchen (Frage oder Kategorie) ..."
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
            />
            <ul className="duel-list duel-picker">
                {[...unused, ...used].map((question) => (
                    <li key={question.id} className={isUsed(question) ? "duel-used" : undefined}>
                        <div>
                            <strong>{question.prompt}</strong>
                            <span>
                                {question.answer} {question.unit} · {question.hints.length} Hinw.
                                {question.category && ` · ${question.category}`}
                                {isUsed(question) && " · schon gespielt"}
                            </span>
                        </div>
                        <button
                            className="back-link"
                            type="button"
                            disabled={pot > 0}
                            onClick={() => act({ type: "select-question", questionId: question.id })}
                        >
                            Nehmen
                        </button>
                    </li>
                ))}
            </ul>
            {questions.length === 0 && (
                <p>
                    Noch keine Fragen. <Link href="/host/duell/fragen">Fragen anlegen</Link>
                </p>
            )}
        </div>
    );

    return (
        <>
            <div className="duel-title-row">
                <h1>{game.title}</h1>
                <div className="duel-buttons">
                    <span className="duel-save" role="status">
                        {offline ? "Keine Verbindung, wird nachgeholt" : saving ? "Speichert …" : "Gespeichert"}
                    </span>
                    <button
                        className="back-link"
                        type="button"
                        disabled={state.history.length === 0}
                        onClick={() => act({ type: "undo" })}
                    >
                        <Undo2 aria-hidden="true" /> Rückgängig
                    </button>
                    <button
                        className="back-link"
                        type="button"
                        disabled={pot > 0}
                        title={pot > 0 ? "Erst den Topf verteilen" : "Siegerbild auf der Anzeige"}
                        onClick={() => act({ type: "finish", finished: !state.finished })}
                    >
                        <Flag aria-hidden="true" /> {state.finished ? "Weiterspielen" : "Spiel beenden"}
                    </button>
                    <a className="back-link" href={`/display/duell/${game.id}`} target="_blank" rel="noreferrer">
                        <MonitorUp aria-hidden="true" /> Anzeige öffnen
                    </a>
                </div>
            </div>
            {error && (
                <p className="status-notice status-error" role="alert">
                    {error}
                </p>
            )}
            <div className="duel-control">
                {round && (
                    <div className="broadcast-panel duel-form duel-live-question">
                        <span className="rail-label">
                            Frage {state.roundNumber}
                            {round.category && ` · ${round.category}`} ·{" "}
                            {round.questionShown
                                ? "auf der Anzeige"
                                : round.wheel
                                  ? "Glücksrad dreht auf der Anzeige"
                                  : "noch verdeckt"}
                        </span>
                        <h2>{round.prompt}</h2>
                        <p className="duel-secret">
                            Antwort:{" "}
                            <strong>
                                {round.answer} {round.unit}
                            </strong>
                            {round.answerShown ? " (aufgedeckt)" : " (nur du siehst das)"}
                        </p>
                        <Explanation explanation={explained?.explanation ?? ""} source={explained?.source ?? ""} />
                        <ol className="duel-hint-list">
                            {round.hints.map((hint, index) => (
                                <li key={index} className={index < round.hintsShown ? "duel-hint-shown" : undefined}>
                                    {hint}
                                </li>
                            ))}
                        </ol>
                        {!round.answerShown && (
                            <div className="duel-buttons" aria-label="Schreibzeit">
                                <Timer aria-hidden="true" />
                                {TIMERS.map((seconds) => (
                                    <button
                                        className="back-link"
                                        type="button"
                                        key={seconds}
                                        onClick={() => act({ type: "start-timer", seconds })}
                                    >
                                        {seconds} s
                                    </button>
                                ))}
                                {round.timerEndsAt && (
                                    <>
                                        <strong className="duel-timer-left">{secondsLeft ?? "…"} s</strong>
                                        <button
                                            className="back-link"
                                            type="button"
                                            onClick={() => act({ type: "stop-timer" })}
                                        >
                                            Stopp
                                        </button>
                                    </>
                                )}
                            </div>
                        )}
                        <div className="duel-buttons">
                            {!round.questionShown && (
                                <button
                                    className="broadcast-action"
                                    type="button"
                                    onClick={() => act({ type: "show-question" })}
                                >
                                    Frage zeigen
                                </button>
                            )}
                            {round.questionShown && round.hintsShown < round.hints.length && !round.answerShown && (
                                <button
                                    className="broadcast-action"
                                    type="button"
                                    onClick={() => act({ type: "show-hint" })}
                                >
                                    Hinweis {round.hintsShown + 1} zeigen
                                </button>
                            )}
                            {round.questionShown && !round.answerShown && (
                                <button
                                    className={
                                        round.hintsShown >= round.hints.length ? "broadcast-action" : "back-link"
                                    }
                                    type="button"
                                    onClick={() => act({ type: "show-answer" })}
                                >
                                    Antwort aufdecken
                                </button>
                            )}
                            {round.hintsShown > 0 && !round.answerShown && (
                                <button className="back-link" type="button" onClick={() => act({ type: "hide-hint" })}>
                                    Hinweis verbergen
                                </button>
                            )}
                            <button
                                className="back-link"
                                type="button"
                                disabled={pot > 0}
                                onClick={() => act({ type: "end-round" })}
                            >
                                Runde beenden
                            </button>
                        </div>
                        {/* A phone has no tooltips: say why the buttons are greyed out. */}
                        {pot > 0 && round.answerShown && (
                            <p className="duel-closest-note">Verteile unten den Topf, dann geht es weiter.</p>
                        )}
                    </div>
                )}
                {(!round || (round.answerShown && pot === 0)) && picker}
                <MoneyBoard
                    sidePot={state.sidePot}
                    chips={state.chips ?? DEFAULT_CHIPS}
                    players={state.players}
                    pot={pot}
                    round={round}
                    roundNumber={state.roundNumber}
                    act={act}
                    correctMoney={correctMoney}
                />
                <GameSettings
                    names={categoryNames}
                    categories={state.categories}
                    chips={state.chips ?? DEFAULT_CHIPS}
                    repeat={state.repeat ?? false}
                    act={act}
                />
            </div>
        </>
    );
}
