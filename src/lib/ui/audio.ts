// The one way to start sound. Call it from a tap: browsers allow nothing before that.
export function openAudio(ref: { current: AudioContext | null }): AudioContext {
    // An iPhone mutes web sounds with its ringer switch, unless the page says it is playing something.
    const session = (navigator as { audioSession?: { type: string } }).audioSession;
    if (session) session.type = "playback";
    if (!ref.current) {
        const context = new AudioContext();
        // A locked screen or a call leaves it asleep; the next tap or the way back wakes it.
        const wake = () => {
            if (context.state !== "running" && context.state !== "closed") void context.resume().catch(() => undefined);
        };
        document.addEventListener("pointerup", wake);
        document.addEventListener("visibilitychange", wake);
        ref.current = context;
    }
    void ref.current.resume();
    return ref.current;
}
