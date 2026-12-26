"use client";

import { useEffect, useEffectEvent, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { report } from "@/lib/report/client";
import { createSupabaseBrowserClient } from "@/lib/supabase/browser";
import { useStayAwake } from "@/lib/ui/use-stay-awake";
import { subscribeToLobby, type LobbyChannel, type LobbyConnectionState } from "./lobby-subscription";

export function useLobbySynchronization(options: {
    gameSessionId: string;
    revision: number;
    isPlayer?: boolean;
    refetch: () => Promise<void>;
}) {
    const [connection, setConnection] = useState({
        gameSessionId: options.gameSessionId,
        state: "connecting" as LobbyConnectionState,
    });
    const getRevision = useEffectEvent(() => options.revision);
    const refetch = useEffectEvent(() => options.refetch());
    useStayAwake(() => void options.refetch().catch(() => undefined));

    useEffect(() => {
        const supabase = createSupabaseBrowserClient();
        const unsubscribe = subscribeToLobby({
            client: {
                channel: (name) => supabase.channel(name),
                removeChannel: (channel: LobbyChannel) => supabase.removeChannel(channel as RealtimeChannel),
            },
            gameSessionId: options.gameSessionId,
            isPlayer: options.isPlayer,
            getRevision,
            refetch,
            onConnectionState: (state) => {
                if (state === "disconnected") report("connection", "Live-Verbindung getrennt");
                setConnection({ gameSessionId: options.gameSessionId, state });
            },
        });

        return () => {
            void unsubscribe();
        };
    }, [options.gameSessionId, options.isPlayer]);

    return connection.gameSessionId === options.gameSessionId ? connection.state : "connecting";
}
