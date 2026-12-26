// What the auctioneer calls while the time runs out, and how much of the bar is left.
export function countdown(endsAt: number | null, pausedLeft: number | null, now: number, seconds: number) {
    const left = pausedLeft ?? (endsAt === null ? null : Math.max(0, endsAt - now));
    if (left === null) return { share: 1, seconds: null, call: "Wer macht den Anfang?" };
    const share = Math.min(1, left / (seconds * 1000));
    const call =
        pausedLeft !== null
            ? "Kurze Pause"
            : share > 0.6
              ? "Wer bietet mehr?"
              : share > 0.3
                ? "Zum Ersten …"
                : "Zum Zweiten …";
    return { share, seconds: Math.ceil(left / 1000), call };
}
