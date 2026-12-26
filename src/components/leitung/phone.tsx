"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTicking, useTimeView } from "@/components/zeit/use-time-view";
import { callBlock, type PlayerAction, type PlayerView } from "@/lib/leitung/game";
import { useStayAwake } from "@/lib/ui/use-stay-awake";
import { useConnect } from "./use-connect";

type Block = ReturnType<typeof callBlock>;

const STATUS: Record<NonNullable<Block>, string> = {
    finished: "Die Sendung ist zu Ende.",
    waiting: "Gleich geht’s los. Schau auf den Fernseher.",
    over: "Aufgelöst! Gleich kommt das nächste Thema.",
    you: "DU BIST DRIN! Sag deine Antwort laut.",
    busy: "Besetzt! Jemand anderes ist in der Leitung.",
    paused: "Kurze Pause.",
    locked: "Falsch! Kurz warten.",
    time: "Die Zeit ist um.",
};

export function CallPhone({ gameId, seat }: { gameId: string; seat: { token: string; name: string } }) {
    useStayAwake(() => undefined);
    const url = `/api/leitung/play/${gameId}`;
    const { view, request, refetch, serverNow, connection } = useTimeView<PlayerView>({
        gameId,
        url,
        token: seat.token,
        initial: null,
        isPlayer: true,
    });
    const [message, setMessage] = useState("");
    const [dialing, setDialing] = useState(false);
    useConnect(view?.round?.connectAt ?? null, refetch, serverNow);

    const send = useCallback(
        async (action: PlayerAction) => {
            // A lost call is dialled again; the server counts it once.
            for (let attempt = 0; attempt < 4; attempt++) {
                try {
                    await request(url, { method: "POST", body: JSON.stringify(action) });
                    return setMessage("");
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
    const round = view?.round;
    const lockedUntil = you?.lockedUntil ?? 0;
    const now = useTicking(Boolean(round?.clock.runningSince != null || lockedUntil), serverNow);
    const time = now || (view?.serverNow ?? 0);
    // The server's answer holds until a lock or the clock runs out; then the phone knows itself.
    const block: Block =
        you?.block === "locked" && lockedUntil <= time
            ? null
            : you?.block === null && round && round.clock.runningSince !== null
              ? round.clock.leftMs - (time - round.clock.runningSince) <= 0
                  ? "time"
                  : null
              : (you?.block ?? null);

    if (!view || !you) return <main className="hl-phone">{message || "Verbinden …"}</main>;

    const calling = you.calling || dialing;
    const status = you.out
        ? "Du schaust gerade zu."
        : view.finished && view.champion
          ? "Du hast gewonnen!"
          : block === "locked"
            ? `Falsch! Noch ${Math.ceil((lockedUntil - time) / 1000)} Sekunden.`
            : block
              ? STATUS[block]
              : calling
                ? "Verbindung wird aufgebaut …"
                : "Die Leitung ist frei. Du hast eine Idee? Dann drück!";

    return (
        <main className={`hl-phone${block === "you" ? " live" : ""}`} lang="de">
            <header>
                <strong>{you.name}</strong>
                <span>{you.money} €</span>
            </header>
            <h1>{round?.topic ?? "Heiße Leitung"}</h1>
            <button
                type="button"
                className="hl-button"
                disabled={you.out || block !== null || calling}
                onClick={() => {
                    if (!round) return;
                    navigator.vibrate?.(60);
                    setDialing(true);
                    void send({ type: "call", round: round.number }).finally(() => setDialing(false));
                }}
            >
                {block === "you" ? "DRIN!" : "ANRUFEN!"}
            </button>
            <p role="status">{status}</p>
            {(message || connection === "disconnected") && <p role="alert">{message || "Keine Verbindung."}</p>}
        </main>
    );
}
