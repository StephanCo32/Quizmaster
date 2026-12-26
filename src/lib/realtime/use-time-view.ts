"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLobbySynchronization } from "@/lib/realtime/use-lobby-synchronization";

type View = { revision: number; serverNow: number };

// One view of a game, kept current, together with what time it is on the server.
export function useTimeView<T extends View>(options: {
    gameId: string;
    url: string;
    initial: T | null;
    token?: string;
    isPlayer?: boolean;
}) {
    const [view, setView] = useState(options.initial);
    const offset = useRef(0);
    const bestTrip = useRef(Infinity);
    const serverNow = useCallback(() => Date.now() + offset.current, []);

    const take = useCallback((next: T, sentAt: number) => {
        // The quickest answer so far tells the server's clock best.
        const trip = Date.now() - sentAt;
        if (trip <= bestTrip.current + 50) {
            bestTrip.current = Math.min(trip, bestTrip.current);
            offset.current = next.serverNow - (sentAt + trip / 2);
        }
        setView((current) => (!current || next.revision >= current.revision ? next : current));
    }, []);

    const request = useCallback(
        async (url: string, init: RequestInit = {}) => {
            const sentAt = Date.now();
            const response = await fetch(url, {
                cache: "no-store",
                ...init,
                headers: {
                    "content-type": "application/json",
                    ...(options.token ? { "x-zeit-token": options.token } : {}),
                },
            });
            const body = await response.json().catch(() => ({}));
            if (!response.ok) throw new Error(body.error ?? "Keine Verbindung.");
            take(body as T, sentAt);
            return body as T;
        },
        [options.token, take],
    );

    const ready = !options.isPlayer || Boolean(options.token);
    const refetch = useCallback(async () => {
        if (ready) await request(options.url);
    }, [ready, request, options.url]);
    const connection = useLobbySynchronization({
        gameSessionId: options.gameId,
        revision: view?.revision ?? 0,
        isPlayer: options.isPlayer,
        refetch,
    });

    // Read once at the start, and again when the channel is open, to miss nothing and to learn the clock.
    useEffect(() => {
        const timer = window.setTimeout(() => void refetch().catch(() => undefined), 0);
        return () => window.clearTimeout(timer);
    }, [refetch, connection]);

    return { view, request, refetch, serverNow, connection };
}

// The server's time, ticking while something is running.
export function useTicking(active: boolean, serverNow: () => number) {
    const [now, setNow] = useState(0);
    useEffect(() => {
        if (!active) return;
        const timer = window.setInterval(() => setNow(serverNow()), 50);
        return () => window.clearInterval(timer);
    }, [active, serverNow]);
    return active ? now : 0;
}
