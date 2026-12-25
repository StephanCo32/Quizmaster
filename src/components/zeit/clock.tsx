import { formatTime } from "@/lib/zeit/game";

// Countdown before the start, then the running time.
export function Clock({ startsAt, now, className }: { startsAt: number; now: number; className: string }) {
    const wait = now === 0 ? null : startsAt - now;
    return (
        <p className={className} role="timer">
            {wait === null ? "…" : wait > 0 ? Math.ceil(wait / 1000) : formatTime(-wait)}
        </p>
    );
}
