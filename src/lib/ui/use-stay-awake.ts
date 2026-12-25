"use client";

import { useEffect, useEffectEvent } from "react";

// Party screens must not dim, and one that was asleep has to catch up at once.
export function useStayAwake(onWake: () => void) {
    const wake = useEffectEvent(onWake);

    useEffect(() => {
        let lock: WakeLockSentinel | null = null;
        let disposed = false;
        const acquire = () => {
            // Refused on low battery and unavailable without HTTPS; the game works either way.
            navigator.wakeLock
                ?.request("screen")
                .then((next) => {
                    if (disposed) void next.release();
                    else lock = next;
                })
                .catch(() => undefined);
        };
        const visible = () => {
            if (document.visibilityState !== "visible") return;
            acquire();
            wake();
        };
        acquire();
        document.addEventListener("visibilitychange", visible);
        // Back on the network: what happened in the meantime is missing.
        window.addEventListener("online", wake);
        return () => {
            disposed = true;
            document.removeEventListener("visibilitychange", visible);
            window.removeEventListener("online", wake);
            void lock?.release().catch(() => undefined);
        };
    }, []);
}
