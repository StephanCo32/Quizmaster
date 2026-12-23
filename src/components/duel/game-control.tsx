"use client";

import { MonitorUp, Undo2 } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { formatMoney, isOut, type DuelAction, type DuelPlayer, type DuelState } from "@/lib/duel/game";
import type { DuelQuestionRow } from "@/lib/supabase/database.types";
import { duelRequest } from "./request";

type Game = { id: string; title: string; state: DuelState; revision: number };

const pickRandom = <T,>(items: T[]) => items[Math.floor(Math.random() * items.length)];

export function GameControl({ initialGame, questions }: { initialGame: Game; questions: DuelQuestionRow[] }) {
    const [game, setGame] = useState(initialGame);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [winners, setWinners] = useState<string[]>([]);
    const [amounts, setAmounts] = useState<Record<string, string>>({});
    const [ante, setAnte] = useState("10");
    const [filter, setFilter] = useState("");
    const inFlight = useRef(false);
    const { state } = game;
    const { round, players, pot } = state;

    async function act(action: DuelAction) {
        if (inFlight.current) return false;
        inFlight.current = true;
        setBusy(true);
        setError(null);
        try {
            const result = await duelRequest<{ game: Game }>(`/api/duel/games/${game.id}`, "POST", { expectedRevision: game.revision, action });
            setGame(result.game);
            return true;
        } catch (failure) {
            setError((failure as Error).message);
            const latest = await duelRequest<{ game: Game }>(`/api/duel/games/${game.id}`, "GET").catch(() => null);
            if (latest) setGame(latest.game);
            return false;
        } finally {
            inFlight.current = false;
            setBusy(false);
        }
    }

    async function award(winnerIds: string[]) {
        if (await act({ type: "award-pot", winnerIds })) setWinners([]);
    }

    async function bet(player: DuelPlayer, amount: number) {
        if (!Number.isInteger(amount) || amount <= 0) return setError("Bitte einen Betrag eingeben.");
        if (await act({ type: "bet", playerId: player.id, amount })) setAmounts((current) => ({ ...current, [player.id]: "" }));
    }

    function correctMoney(player: DuelPlayer) {
        const input = window.prompt(`Neuer Kontostand für ${player.name} (ohne Einsatz):`, String(player.money));
        if (input === null) return;
        const money = Number(input.trim());
        if (!input.trim() || !Number.isInteger(money) || money < 0) return setError("Bitte eine ganze Zahl ab 0 eingeben.");
        void act({ type: "set-money", playerId: player.id, money });
    }

    const needle = filter.trim().toLowerCase();
    const matching = questions.filter((question) => !needle || `${question.prompt} ${question.category}`.toLowerCase().includes(needle));
    const unused = matching.filter((question) => !state.usedQuestionIds.includes(question.id));
    const used = matching.filter((question) => state.usedQuestionIds.includes(question.id));

    const picker = (
        <div className="broadcast-panel duel-form">
            <div className="duel-title-row">
                <h2>Frage auswählen ({unused.length} offen)</h2>
                <button className="back-link" type="button" disabled={busy || pot > 0 || unused.length === 0} onClick={() => void act({ type: "select-question", questionId: pickRandom(unused).id })}>Zufällige Frage</button>
            </div>
            {pot > 0 && <p>Erst den Topf verteilen oder zurückgeben.</p>}
            <input aria-label="Fragen suchen" placeholder="Suchen (Frage oder Kategorie) ..." value={filter} onChange={(event) => setFilter(event.target.value)} />
            <ul className="duel-list duel-picker">
                {[...unused, ...used].map((question) => (
                    <li key={question.id} className={state.usedQuestionIds.includes(question.id) ? "duel-used" : undefined}>
                        <div><strong>{question.prompt}</strong><span>{question.answer} {question.unit} · {question.hints.length} Hinw.{question.category && ` · ${question.category}`}{state.usedQuestionIds.includes(question.id) && " · schon gespielt"}</span></div>
                        <button className="back-link" type="button" disabled={busy || pot > 0} onClick={() => void act({ type: "select-question", questionId: question.id })}>Nehmen</button>
                    </li>
                ))}
            </ul>
            {questions.length === 0 && <p>Noch keine Fragen. <Link href="/host/duell/fragen">Fragen anlegen</Link></p>}
        </div>
    );

    return (
        <>
            <div className="duel-title-row">
                <h1>{game.title}</h1>
                <div className="duel-buttons">
                    <button className="back-link" type="button" disabled={busy || state.history.length === 0} onClick={() => void act({ type: "undo" })}><Undo2 aria-hidden="true" /> Rückgängig</button>
                    <a className="back-link" href={`/display/duell/${game.id}`} target="_blank" rel="noreferrer"><MonitorUp aria-hidden="true" /> Anzeige öffnen</a>
                </div>
            </div>
            {error && <p className="status-notice status-error" role="alert">{error}</p>}
            <div className="duel-columns">
                <section>
                    {round && (
                        <div className="broadcast-panel duel-form duel-live-question">
                            <span className="rail-label">Frage {state.roundNumber} · {round.questionShown ? "auf der Anzeige" : "noch verdeckt"}</span>
                            <h2>{round.prompt}</h2>
                            <p className="duel-secret">Antwort: <strong>{round.answer} {round.unit}</strong>{round.answerShown ? " (aufgedeckt)" : " (nur du siehst das)"}</p>
                            <ol className="duel-hint-list">
                                {round.hints.map((hint, index) => <li key={index} className={index < round.hintsShown ? "duel-hint-shown" : undefined}>{hint}</li>)}
                            </ol>
                            <div className="duel-buttons">
                                {!round.questionShown && <button className="broadcast-action" type="button" disabled={busy} onClick={() => void act({ type: "show-question" })}>Frage zeigen</button>}
                                {round.questionShown && round.hintsShown < round.hints.length && !round.answerShown && <button className="broadcast-action" type="button" disabled={busy} onClick={() => void act({ type: "show-hint" })}>Hinweis {round.hintsShown + 1} zeigen</button>}
                                {round.questionShown && !round.answerShown && <button className={round.hintsShown >= round.hints.length ? "broadcast-action" : "back-link"} type="button" disabled={busy} onClick={() => void act({ type: "show-answer" })}>Antwort aufdecken</button>}
                                {round.hintsShown > 0 && !round.answerShown && <button className="back-link" type="button" disabled={busy} onClick={() => void act({ type: "hide-hint" })}>Hinweis verbergen</button>}
                                <button className="back-link" type="button" disabled={busy || pot > 0} title={pot > 0 ? "Erst den Topf verteilen" : undefined} onClick={() => void act({ type: "end-round" })}>Runde beenden</button>
                            </div>
                        </div>
                    )}
                    {(!round || (round.answerShown && pot === 0)) && picker}
                </section>
                <section className="broadcast-panel duel-form">
                    <div className="duel-title-row">
                        <h2>Topf: {formatMoney(pot)}</h2>
                        <div className="duel-buttons">
                            {winners.length > 1 && <button className="broadcast-action" type="button" disabled={busy || pot === 0} onClick={() => void award(winners)}>Topf teilen ({winners.length})</button>}
                            {pot > 0 && <button className="back-link" type="button" disabled={busy} onClick={() => void act({ type: "refund" })}>Einsätze zurück</button>}
                        </div>
                    </div>
                    <div className="duel-ante">
                        <label>Grundeinsatz für alle<input type="number" min={1} value={ante} onChange={(event) => setAnte(event.target.value)} /></label>
                        <button className="back-link" type="button" disabled={busy || !(Number(ante) > 0)} onClick={() => void act({ type: "ante", amount: Math.floor(Number(ante)) })}>Einziehen</button>
                    </div>
                    <ul className="duel-list duel-money-list">
                        {players.map((player) => (
                            <li key={player.id} className={player.folded || isOut(player) ? "duel-used" : undefined} style={{ borderLeft: `8px solid ${player.color}` }}>
                                <div>
                                    <strong>{player.name}</strong>
                                    <span><button className="duel-money-button" type="button" disabled={busy} title="Kontostand korrigieren" onClick={() => correctMoney(player)}>{formatMoney(player.money)}</button>{player.stake > 0 && ` · Einsatz ${formatMoney(player.stake)}`}{isOut(player) && " · ausgeschieden"}{player.folded && " · ausgestiegen"}</span>
                                </div>
                                <form className="duel-bet" onSubmit={(event) => { event.preventDefault(); void bet(player, Number(amounts[player.id])); }}>
                                    <input aria-label={`Einsatz ${player.name}`} type="number" min={1} inputMode="numeric" placeholder="€" value={amounts[player.id] ?? ""} onChange={(event) => setAmounts({ ...amounts, [player.id]: event.target.value })} />
                                    <button className="back-link" type="submit" disabled={busy || player.money === 0 || !amounts[player.id]}>Setzen</button>
                                </form>
                                <button className="back-link" type="button" disabled={busy || player.money === 0} onClick={() => void bet(player, player.money)}>All-in</button>
                                <button className="back-link" type="button" disabled={busy || isOut(player)} onClick={() => void act({ type: "fold", playerId: player.id, folded: !player.folded })}>{player.folded ? "Wieder rein" : "Aussteigen"}</button>
                                <label className="duel-check"><input type="checkbox" checked={winners.includes(player.id)} onChange={(event) => setWinners(event.target.checked ? [...winners, player.id] : winners.filter((id) => id !== player.id))} /> teilt</label>
                                <button className="broadcast-action" type="button" disabled={busy || pot === 0} onClick={() => void award([player.id])}>Gewinnt</button>
                            </li>
                        ))}
                    </ul>
                </section>
            </div>
        </>
    );
}
