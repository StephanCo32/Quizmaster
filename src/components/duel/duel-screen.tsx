"use client";

import { useEffect, useState } from "react";
import { formatMoney, isOut, type DuelScreen } from "@/lib/duel/game";
import { useLobbySynchronization } from "@/lib/realtime/use-lobby-synchronization";

export function DuelScreenView({ gameId, initialScreen }: { gameId: string; initialScreen: DuelScreen }) {
    const [screen, setScreen] = useState(initialScreen);

    async function refresh() {
        const response = await fetch(`/api/duel/screen/${gameId}`, { cache: "no-store" });
        if (!response.ok) throw new Error("duel_screen_unavailable");
        const next = (await response.json()) as DuelScreen;
        setScreen((current) => (next.revision >= current.revision ? next : current));
    }

    const connection = useLobbySynchronization({ gameSessionId: gameId, revision: screen.revision, refetch: refresh });

    // Catch up on anything that happened before the channel was open.
    useEffect(() => {
        if (connection !== "connected") return;
        let cancelled = false;
        void fetch(`/api/duel/screen/${gameId}`, { cache: "no-store" })
            .then((response) => (response.ok ? (response.json() as Promise<DuelScreen>) : null))
            .then((next) => { if (next && !cancelled) setScreen((current) => (next.revision >= current.revision ? next : current)); })
            .catch(() => undefined);
        return () => { cancelled = true; };
    }, [connection, gameId]);

    const { question, players } = screen;
    const top = Math.max(...players.map((player) => player.money + player.stake));

    return (
        <main className="duel-screen">
            <header className="duel-screen-header">
                <strong>Duell um die Geld</strong>
                <span>{screen.roundNumber > 0 ? `Frage ${screen.roundNumber}` : screen.title}</span>
                <span className={`duel-live${connection === "connected" ? "" : " duel-live-off"}`}>{connection === "connected" ? "Live" : "Verbinde..."}</span>
            </header>
            <section className="duel-stage">
                {question ? (
                    <>
                        <h1 className={question.prompt.length > 90 ? "duel-question duel-question-long" : "duel-question"}>{question.prompt}</h1>
                        {question.hints.length > 0 && (
                            <ol className="duel-hints">
                                {question.hints.map((hint, index) => <li key={index}><span>Hinweis {index + 1}</span>{hint}</li>)}
                            </ol>
                        )}
                        {question.answer !== null && <p className="duel-answer">{question.answer} <small>{question.unit}</small></p>}
                    </>
                ) : (
                    <h1 className="duel-question duel-idle">{screen.roundNumber === 0 ? screen.title : "Gleich geht's weiter"}</h1>
                )}
                {screen.pot > 0 && <p className="duel-pot">Im Topf <strong>{formatMoney(screen.pot)}</strong></p>}
            </section>
            <ul className="duel-players" style={{ gridTemplateColumns: `repeat(${Math.min(players.length, 4)}, minmax(0, 1fr))` }}>
                {players.map((player) => (
                    <li key={player.id} className={[isOut(player) ? "duel-out" : "", player.folded ? "duel-folded" : "", player.money + player.stake === top && top > 0 ? "duel-leader" : ""].join(" ")} style={{ borderTopColor: player.color }}>
                        <span className="duel-name">{player.name}</span>
                        <strong key={player.money} className="duel-money">{formatMoney(player.money)}</strong>
                        <span className="duel-stake">{isOut(player) ? "Ausgeschieden" : player.folded ? "Ausgestiegen" : player.stake > 0 ? (player.money === 0 ? `All-in ${formatMoney(player.stake)}` : `Einsatz ${formatMoney(player.stake)}`) : " "}</span>
                    </li>
                ))}
            </ul>
        </main>
    );
}
