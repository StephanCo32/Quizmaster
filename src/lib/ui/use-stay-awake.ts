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
        // Some phones only allow it after a tap, and take it away again when they like.
        const tapped = () => {
            if (!lock || lock.released) acquire();
        };
        acquire();
        document.addEventListener("pointerdown", tapped);
        document.addEventListener("visibilitychange", visible);
        // Back on the network: what happened in the meantime is missing.
        window.addEventListener("online", wake);
        return () => {
            disposed = true;
            document.removeEventListener("visibilitychange", visible);
            document.removeEventListener("pointerdown", tapped);
            window.removeEventListener("online", wake);
            void lock?.release().catch(() => undefined);
        };
    }, []);
}
