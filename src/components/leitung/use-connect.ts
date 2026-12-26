"use client";

import { useEffect } from "react";

// Nothing is written when a ringing phone is put through, so every page asks again at that moment.
export function useConnect(connectAt: number | null, refetch: () => Promise<void>, serverNow: () => number) {
    useEffect(() => {
        if (connectAt === null) return;
        const timer = window.setTimeout(
            () => void refetch().catch(() => undefined),
            Math.max(0, connectAt - serverNow()) + 150,
        );
        return () => window.clearTimeout(timer);
    }, [connectAt, refetch, serverNow]);
}
