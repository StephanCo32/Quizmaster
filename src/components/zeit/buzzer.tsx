"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { formatTime, type PlayerAction, type PlayerView } from "@/lib/zeit/game";
import { useTicking, useTimeView } from "./use-time-view";

function storedToken(gameId: string) {
    const key = `zeit:${gameId}`;
    const token = localStorage.getItem(key) ?? crypto.randomUUID();
    localStorage.setItem(key, token);
    return token;
}

export function Buzzer({ gameId }: { gameId: string }) {
    const [token, setToken] = useState("");
    useEffect(() => {
        const timer = window.setTimeout(() => setToken(storedToken(gameId)), 0);
        return () => window.clearTimeout(timer);
    }, [gameId]);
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
    const startsAt = view?.startsAt ?? null;
    const round = view?.round ?? 0;
    const now = useTicking(startsAt !== null, serverNow);
    // The finger on the buzzer, as this phone knows it.
    const held = useRef<{ round: number; startsAt: number; limit: number } | null>(null);
    const [pressed, setPressed] = useState(false);
    const [done, setDone] = useState(0);
    // The round this page has had a finger on the buzzer in.
    const [touched, setTouched] = useState(0);

    const release = useCallback(() => {
        const hold = held.current;
        if (!hold) return;
        held.current = null;
        setPressed(false);
        const ms = Math.round(Math.min(serverNow() - hold.startsAt, hold.limit));
        if (ms > 0) setDone(hold.round);
        send({ type: "release", round: hold.round, ms });
    }, [send, serverNow]);

    const canPress = Boolean(
        startsAt !== null && now > 0 && now < startsAt && you && you.remainingMs > 0 && !you.released && done !== round,
    );
    function press() {
        if (!canPress || held.current || !you || startsAt === null) return;
        held.current = { round, startsAt, limit: you.remainingMs };
        setPressed(true);
        setTouched(round);
        navigator.vibrate?.(30);
        send({ type: "press", round });
    }

    // An empty pool lets go by itself; so do a locked screen and a cancelled round.
    useEffect(() => {
        const hold = held.current;
        const over = view && (view.startsAt !== hold?.startsAt || view.you?.released);
        if (hold && (now - hold.startsAt >= hold.limit || over)) release();
    }, [now, view, release]);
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
            : you.lastMs === null
              ? "Warte auf den Start"
              : you.wonLast
                ? `Runde gewonnen mit ${formatTime(you.lastMs)}`
                : `Du hast ${formatTime(you.lastMs)} eingesetzt`;

    return (
        <main className="zeit-phone" lang="de">
            <header>
                <strong>{you.name}</strong>
                <span>{you.wins === 1 ? "1 Runde gewonnen" : `${you.wins} Runden gewonnen`}</span>
            </header>
            <p className="zeit-remaining">
                <span>Deine Zeit</span>
                <b>{formatTime(you.remainingMs)}</b>
            </p>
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
