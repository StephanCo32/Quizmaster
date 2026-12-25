"use client";

import { useEffect, useEffectEvent, useState } from "react";

// A device whose clock runs ahead reaches zero before the server does, so ask a few more times.
const RETRY_DELAYS_MS = [0, 1500, 3000, 6000];

export function useCountdown(deadline: string | null, pausedSeconds: number | null, onExpired: () => void) {
    const [now, setNow] = useState<number | null>(null);
    const secondsRemaining =
        deadline && now !== null ? Math.max(0, Math.ceil((new Date(deadline).getTime() - now) / 1000)) : pausedSeconds;
    const expired = useEffectEvent(onExpired);

    useEffect(() => {
        if (!deadline) return;
        const initialTimer = window.setTimeout(() => setNow(Date.now()), 0);
        const timer = window.setInterval(() => setNow(Date.now()), 1000);
        return () => {
            window.clearTimeout(initialTimer);
            window.clearInterval(timer);
        };
    }, [deadline]);

    const isExpired = deadline !== null && secondsRemaining === 0;
    useEffect(() => {
        if (!isExpired) return;
        const timers = RETRY_DELAYS_MS.map((delay) => window.setTimeout(expired, delay));
        return () => timers.forEach(window.clearTimeout);
    }, [isExpired, deadline]);

    return secondsRemaining;
}
