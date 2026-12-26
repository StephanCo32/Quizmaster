"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { type PlayerAction, type PlayerView } from "@/lib/zeit/game";
import { useTicking, useTimeView } from "@/lib/realtime/use-time-view";
import { useStayAwake } from "@/lib/ui/use-stay-awake";

function storedToken(gameId: string) {
    const key = `zeit:${gameId}`;
    const token = localStorage.getItem(key) ?? crypto.randomUUID();
    localStorage.setItem(key, token);
    return token;
}

// seat: a Player from the Lobby, who needs no name to type.
export function Buzzer({ gameId, seat }: { gameId: string; seat?: { token: string; name: string } }) {
    useStayAwake(() => undefined);
    const [token, setToken] = useState(seat?.token ?? "");
    const lobbyPlayer = Boolean(seat);
    useEffect(() => {
        if (lobbyPlayer) return;
        const timer = window.setTimeout(() => setToken(storedToken(gameId)), 0);
        return () => window.clearTimeout(timer);
    }, [gameId, lobbyPlayer]);
    const url = `/api/zeit/play/${gameId}`;
    const { view, request, serverNow, connection } = useTimeView<PlayerView>({
        gameId,
        url,
        token,
        initial: null,
        isPlayer: true,
    });
    const [name, setName] = useState("");
    const [message, setMessage] = useState("");

    // Press and release must arrive in that order, and a lost one is sent again.
    const queue = useRef(Promise.resolve());
    const send = useCallback(
        (action: PlayerAction) => {
            queue.current = queue.current.then(async () => {
                for (let attempt = 0; attempt < 6; attempt++) {
                    try {
                        await request(url, { method: "POST", body: JSON.stringify(action), keepalive: true });
                        return setMessage("");
                    } catch (error) {
                        setMessage((error as Error).message);
                        await new Promise((resolve) => setTimeout(resolve, 500 * 2 ** attempt));
                    }
                }
            });
        },
        [request, url],
    );

    const you = view?.you;
    // Somebody who came into the Lobby after the start sits down by themselves.
    const sat = useRef(false);
    const seatName = seat?.name;
    useEffect(() => {
        if (!seatName || !view || view.you || sat.current) return;
        sat.current = true;
        send({ type: "join", name: seatName });
    }, [seatName, view, send]);
    const startsAt = view?.startsAt ?? null;
    const round = view?.round ?? 0;
    const now = useTicking(startsAt !== null, serverNow);
    // The finger on the buzzer, as this phone knows it.
    const held = useRef<{ round: number; startsAt: number } | null>(null);
    const [pressed, setPressed] = useState(false);
    const [done, setDone] = useState(0);
    // The round this page has had a finger on the buzzer in.
    const [touched, setTouched] = useState(0);

    const release = useCallback(() => {
        const hold = held.current;
        if (!hold) return;
        held.current = null;
        setPressed(false);
        const ms = Math.round(serverNow() - hold.startsAt);
        if (ms > 0) setDone(hold.round);
        send({ type: "release", round: hold.round, ms });
    }, [send, serverNow]);

    const canPress = Boolean(
        startsAt !== null && now > 0 && now < startsAt && you && !you.empty && !you.released && done !== round,
    );
    function press() {
        if (!canPress || held.current || !you || startsAt === null) return;
        held.current = { round, startsAt };
        setPressed(true);
        setTouched(round);
        navigator.vibrate?.(30);
        send({ type: "press", round });
    }

    // The server lets go of an empty pool; so do a locked screen and a cancelled round.
    useEffect(() => {
        const hold = held.current;
        const over = view && (view.startsAt !== hold?.startsAt || view.you?.released);
        if (hold && over) release();
    }, [view, release]);
    useEffect(() => {
        const hidden = () => document.visibilityState === "hidden" && release();
        document.addEventListener("visibilitychange", hidden);
        window.addEventListener("pagehide", release);
        return () => {
            document.removeEventListener("visibilitychange", hidden);
            window.removeEventListener("pagehide", release);
        };
    }, [release]);
    // A reload lost the finger: the server still thinks this phone is holding.
    const stale = Boolean(you?.holding && !pressed && touched !== round && startsAt !== null);
    useEffect(() => {
        if (stale && !held.current)
            send({ type: "release", round, ms: Math.round(serverNow() - (startsAt as number)) });
    }, [stale, round, startsAt, send, serverNow]);

    if (!view) return <main className="zeit-phone">Verbinden …</main>;

    if (!you)
        return (
            <main className="zeit-phone" lang="de">
                <form
                    onSubmit={(event) => {
                        event.preventDefault();
                        send({ type: "join", name });
                    }}
                >
                    <h1>Zeitauktion</h1>
                    <label>
                        Dein Name
                        <input required maxLength={20} value={name} onChange={(event) => setName(event.target.value)} />
                    </label>
                    <button className="broadcast-action" type="submit">
                        Mitspielen
                    </button>
                    {message && <p role="alert">{message}</p>}
                </form>
            </main>
        );

    const running = startsAt !== null && now > 0 && now >= startsAt;
    const status = view.finished
        ? you.champion
            ? "Du hast gewonnen!"
            : "Spiel vorbei"
        : startsAt !== null
          ? pressed
              ? running
                  ? "Du hältst"
                  : "Bereit: halte fest"
              : you.released || done === round
                ? "Losgelassen"
                : running
                  ? "Diese Runde läuft ohne dich"
                  : "Jetzt drücken und halten"
          : view.voided
            ? "Niemand hat gedrückt"
            : you.wonLast
              ? "Runde gewonnen!"
              : view.round > 1
                ? "Runde vorbei"
                : "Warte auf den Start";

    return (
        <main className="zeit-phone" lang="de">
            <header>
                <strong>{you.name}</strong>
                <span>{you.wins === 1 ? "1 Runde gewonnen" : `${you.wins} Runden gewonnen`}</span>
            </header>
            <button
                type="button"
                className="zeit-buzzer"
                aria-pressed={pressed}
                disabled={!canPress && !pressed}
                onPointerDown={(event) => {
                    event.currentTarget.setPointerCapture(event.pointerId);
                    press();
                }}
                onPointerUp={release}
                onPointerCancel={release}
                onContextMenu={(event) => event.preventDefault()}
                onKeyDown={(event) => (event.key === " " || event.key === "Enter") && !event.repeat && press()}
                onKeyUp={(event) => (event.key === " " || event.key === "Enter") && release()}
            >
                Buzzer
            </button>
            <p className="zeit-status" role="status">
                {status}
            </p>
            {(message || connection === "disconnected") && <p role="alert">{message || "Keine Verbindung."}</p>}
        </main>
    );
}
