// An old telephone with two bells: a clapper strikes them in turn, 22 times a second, three rings in a row.
const BELLS = [
    [1330, 2210, 3490],
    [1610, 2650, 4170],
];
const STRIKE = 1 / 22;
const RING_SECONDS = 1;
const PAUSE_SECONDS = 0.35;

export function ringPhone(context: BaseAudioContext) {
    // Loud without distorting.
    const loud = context.createDynamicsCompressor();
    loud.connect(context.destination);
    for (let ring = 0; ring < 3; ring++) {
        const start = context.currentTime + ring * (RING_SECONDS + PAUSE_SECONDS);
        const strikes = Math.floor(RING_SECONDS / STRIKE);
        BELLS.forEach((partials, bell) =>
            partials.forEach((frequency, partial) => {
                const oscillator = context.createOscillator();
                const gain = context.createGain();
                oscillator.type = partial ? "sine" : "square";
                oscillator.frequency.value = frequency;
                gain.gain.setValueAtTime(0, start);
                for (let i = bell; i < strikes; i += 2) {
                    gain.gain.setValueAtTime(0.3 / (partial + 1), start + i * STRIKE);
                    gain.gain.exponentialRampToValueAtTime(0.01, start + (i + 2) * STRIKE - 0.005);
                }
                gain.gain.linearRampToValueAtTime(0, start + RING_SECONDS + 0.15);
                oscillator.connect(gain).connect(loud);
                oscillator.start(start);
                oscillator.stop(start + RING_SECONDS + 0.2);
            }),
        );
    }
}
