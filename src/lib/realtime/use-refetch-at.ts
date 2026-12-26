"use client";

import { useEffect } from "react";

// Nothing is written when a moment passes (a phone is put through, the hammer falls), so every page asks
// again then. If the answer still shows the same moment, it asks once more a little later.
export function useRefetchAt(at: number | null, refetch: () => Promise<void>, serverNow: () => number) {
    useEffect(() => {
        if (at === null) return;
        let timer: number;
        const ask = (wait: number) => {
            timer = window.setTimeout(() => {
                void refetch().catch(() => undefined);
                ask(1000);
            }, wait);
        };
        ask(Math.max(0, at - serverNow()) + 300);
        return () => window.clearTimeout(timer);
    }, [at, refetch, serverNow]);
}
