"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { useTicking, useTimeView } from "@/lib/realtime/use-time-view";
import { useRefetchAt } from "@/lib/realtime/use-refetch-at";
import type { PlayerAction, PlayerView, PublicRound } from "@/lib/rangelei/game";
import { useStayAwake } from "@/lib/ui/use-stay-awake";
import { clockText, headline, Ladder, Lives } from "./parts";

type Send = (action: PlayerAction) => Promise<void>;

export function RangeleiPhone({ gameId, seat }: { gameId: string; seat: { token: string; name: string } }) {
    useStayAwake(() => undefined);
    const url = `/api/rangelei/play/${gameId}`;
    const { view, request, refetch, serverNow, connection } = useTimeView<PlayerView>({
        gameId,
        url,
        token: seat.token,
        initial: null,
        isPlayer: true,
    });
    const [message, setMessage] = useState("");
    const endsAt = view?.round?.turn.endsAt ?? null;
    useRefetchAt(endsAt, refetch, serverNow);
    const now = useTicking(endsAt !== null, serverNow);

    const send = useCallback(
        async (action: PlayerAction) => {
            // A lost tap is sent again; sending it twice changes nothing.
            for (let attempt = 0; attempt < 3; attempt++) {
                try {
                    await request(url, { method: "POST", body: JSON.stringify(action) });
                    setMessage("");
                    return;
                } catch (error) {
                    setMessage((error as Error).message);
                    await new Promise((resolve) => setTimeout(resolve, 400 * 2 ** attempt));
                }
            }
        },
        [request, url],
    );

    // Somebody who came into the Lobby after the start sits down by themselves.
    const sat = useRef(false);
    useEffect(() => {
        if (!view || view.you || sat.current) return;
        sat.current = true;
        void send({ type: "join", name: seat.name });
    }, [view, send, seat.name]);

    const you = view?.you;
    if (!view || !you) return <main className="rank-phone">{message || "Verbinden …"}</main>;

    const { round } = view;
    const turn = round?.turn;
    const mine = Boolean(round && !round.over && turn?.playerId === you.id);
    const left = turn?.pausedLeft ?? (endsAt === null ? null : endsAt - (now || view.serverNow));

    return (
        <main className="rank-phone" lang="de">
            <header>
                <strong>{you.name}</strong>
                {left !== null && <span className="rank-clock">{clockText(left)}</span>}
                <Lives lives={round ? you.lives : view.lives} />
            </header>

            {!round ? (
                <p className="rank-wait" role="status">
                    Du bist dabei! Der Host sucht eine Liste aus.
                </p>
            ) : (
                <>
                    <p className="rank-says" role="status">
                        {mine && !round.result && !turn!.locked ? "Du bist dran!" : headline(round, view.winners)}
                    </p>
                    {mine && !round.result && !turn!.locked ? (
                        <Choosing key={turn!.number} round={round} send={send} />
                    ) : (
                        <>
                            {!round.over && (
                                <ul className="rank-options" aria-label="Auswahl">
                                    {round.offered.map((entry) => (
                                        <li key={entry.id}>
                                            <button
                                                type="button"
                                                disabled
                                                className={entry.id === turn!.entryId ? "picked" : undefined}
                                            >
                                                {entry.name}
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                            <Ladder round={round} />
                        </>
                    )}
                </>
            )}
            {(message || connection === "disconnected") && <p role="alert">{message || "Keine Verbindung."}</p>}
        </main>
    );
}

// First the entry, then the gap it belongs in. Both can be changed until it is locked.
function Choosing({ round, send }: { round: PublicRound; send: Send }) {
    const { turn } = round;
    const [entryId, setEntryId] = useState(turn.entryId);
    const [slot, setSlot] = useState(turn.slot);
    const entry = round.offered.find((item) => item.id === entryId);
    const choose = (entryId: string | null, slot: number | null) => {
        setEntryId(entryId);
        setSlot(slot);
        void send({ type: "choose", turn: turn.number, entryId, slot });
    };

    if (!entry)
        return (
            <>
                <p>Welchen Eintrag setzt du ein?</p>
                <ul className="rank-options" aria-label="Auswahl">
                    {round.offered.map((item) => (
                        <li key={item.id}>
                            <button type="button" onClick={() => choose(item.id, null)}>
                                {item.name}
                            </button>
                        </li>
                    ))}
                </ul>
                <Ladder round={round} />
            </>
        );

    const gap = (at: number) => {
        const word = at === 0 ? "darüber" : at === round.ranking.length ? "darunter" : "dazwischen";
        const above = round.ranking[at - 1]?.name;
        const below = round.ranking[at]?.name;
        const where = !above ? `über ${below}` : !below ? `unter ${above}` : `zwischen ${above} und ${below}`;
        return (
            <li className="rank-gap">
                <button
                    type="button"
                    aria-pressed={slot === at}
                    aria-label={`Hier: ${where}`}
                    onClick={() => choose(entryId, at)}
                >
                    {slot === at ? `✓ ${entry.name}` : `Hier: ${word}`}
                </button>
            </li>
        );
    };
    return (
        <>
            <h2>{entry.name}</h2>
            <p>Wo gehört der Eintrag hin?</p>
            <small>▲ {round.top}</small>
            <ol className="rank-gaps">
                {gap(0)}
                {round.ranking.map((card, index) => (
                    <Fragment key={card.id}>
                        <li className="rank-card">
                            <strong>{card.name}</strong>
                            <span>{card.value}</span>
                        </li>
                        {gap(index + 1)}
                    </Fragment>
                ))}
            </ol>
            <small>▼ {round.bottom}</small>
            <div className="rank-confirm">
                <button
                    className="broadcast-action"
                    type="button"
                    disabled={slot === null}
                    onClick={() => void send({ type: "lock", turn: turn.number, entryId: entry.id, slot: slot! })}
                >
                    Festlegen
                </button>
                <button className="back-link" type="button" onClick={() => choose(null, null)}>
                    Anderer Eintrag
                </button>
            </div>
        </>
    );
}
