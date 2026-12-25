"use client";

import { useCallback, useEffect, useState } from "react";
import { useLobbySynchronization } from "@/lib/realtime/use-lobby-synchronization";
import { useStayAwake } from "@/lib/ui/use-stay-awake";

// Phones and the TV change pages by themselves when the Host picks another game.
export function FollowParty(props: { partyId: string; partyCode: string; shown: string; revision: number }) {
    const { partyId, partyCode, shown } = props;
    const [revision, setRevision] = useState(props.revision);
    const check = useCallback(async () => {
        const response = await fetch(`/api/party-game/${partyCode}`, { cache: "no-store" });
        if (!response.ok) throw new Error("party_game_unavailable");
        const next = (await response.json()) as { key: string; revision: number };
        if (next.key !== shown) window.location.reload();
        else setRevision(next.revision);
    }, [partyCode, shown]);
    const connection = useLobbySynchronization({ gameSessionId: `party-${partyId}`, revision, refetch: check });

    // Nobody should have to unlock their phone when the next round starts.
    useStayAwake(() => void check().catch(() => undefined));

    // The choice may have changed before the channel was open.
    useEffect(() => {
        if (connection !== "connected") return;
        const timer = window.setTimeout(() => void check().catch(() => undefined), 0);
        return () => window.clearTimeout(timer);
    }, [connection, check]);

    return null;
}
