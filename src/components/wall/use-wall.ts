"use client";

import { useCallback, useState } from "react";
import { useRefetchAt } from "@/lib/realtime/use-refetch-at";
import { useTicking, useTimeView } from "@/lib/realtime/use-time-view";
import type { WallView } from "@/lib/wall/game";
import { useStayAwake } from "@/lib/ui/use-stay-awake";

// What all three views share: the newest board, the running clock and sending.
export function useWall(options: {
    gameId: string;
    url: string;
    initial: WallView | null;
    token?: string;
    isPlayer?: boolean;
}) {
    useStayAwake(() => undefined);
    const { url } = options;
    const { view: fresh, request, refetch, serverNow, connection } = useTimeView<WallView>(options);
    const view = fresh ?? options.initial;
    const [message, setMessage] = useState("");
    const endsAt = view?.game?.turn.endsAt ?? null;
    useRefetchAt(endsAt, refetch, serverNow);
    const now = useTicking(endsAt !== null, serverNow);
    const left = view?.game?.turn.pausedLeft ?? (endsAt === null ? null : endsAt - (now || view!.serverNow));

    const send = useCallback(
        async (action: object) => {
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

    return { view, left, send, message: message || (connection === "disconnected" ? "Keine Verbindung." : "") };
}
