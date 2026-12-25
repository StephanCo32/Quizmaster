"use client";

import { useState } from "react";

type Round = { phase: string | null } | null | undefined;

// A round that leaves Captioning for nothing had no captions. The screen that watched it says so
// until the next round starts.
export function useCancelledRound(round: Round, live: boolean) {
    const phase = round?.phase ?? null;
    const [seen, setSeen] = useState(phase);
    const [cancelled, setCancelled] = useState(false);
    if (phase !== seen) {
        setSeen(phase);
        setCancelled(seen === "captioning" && phase === null);
    }
    return cancelled && live;
}
