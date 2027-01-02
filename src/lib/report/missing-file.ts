// A page can ask for a file that is gone, mostly one that was open while a new version went out.
// Loading the page again brings the current one.
const KEY = "quizmaster.reloaded-at";

export function reloadsForMissingFile(error: Error, storage: () => Storage, now: number, online: boolean) {
    const missing = error.name === "ChunkLoadError" || error.message.includes("Failed to load chunk");
    // Without a network the page would be lost altogether.
    if (!missing || !online) return false;
    try {
        // Once a minute at most: a file that stays away must not reload the page for ever.
        if (now - Number(storage().getItem(KEY)) < 60_000) return false;
        storage().setItem(KEY, String(now));
        return true;
    } catch {
        return false;
    }
}
