// Tiefenblubb's water sounds and music are made on the spot: no audio files, nothing borrowed.
type Out = { context: BaseAudioContext; out: AudioNode };
export type Effect = "shot" | "stick" | "pop" | "fall" | "power" | "ceiling" | "danger" | "over" | "record";

function tone(
    { context, out }: Out,
    at: number,
    frequency: number,
    seconds: number,
    volume: number,
    wave: OscillatorType = "sine",
    slideTo = frequency,
) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(frequency, at);
    oscillator.frequency.exponentialRampToValueAtTime(slideTo, at + seconds);
    gain.gain.setValueAtTime(0.001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, at + seconds);
    oscillator.connect(gain).connect(out);
    oscillator.start(at);
    oscillator.stop(at + seconds + 0.05);
}

const BASE = 392;
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16];
// Every effect slides upwards like a drop.
const SLIDE = 1.6;
const LOUD = 0.2;
const BAR = 3.2;
const CHORDS = [
    [0, 4, 7],
    [-3, 0, 4],
    [-7, -3, 0],
    [-5, -1, 2],
];
const STEPS = [0, 1, 2, 1];

const note = (base: number, semitones: number) => base * 2 ** (semitones / 12);

// `step` is how far into a chain or a group of bubbles this sound is: it climbs.
export function playEffect(to: Out, effect: Effect, at: number, step = 0) {
    const up = (i: number) => note(BASE, SCALE[Math.min(i, SCALE.length - 1)]);
    const play = (offset: number, frequency: number, seconds: number, volume = LOUD, slideTo = frequency * SLIDE) =>
        tone(to, at + offset, frequency, seconds, volume, "sine", slideTo);
    if (effect === "shot") play(0, BASE / 2, 0.14, LOUD, BASE);
    else if (effect === "stick") play(0, BASE * 0.6, 0.07, LOUD * 0.6);
    else if (effect === "pop") play(0, up(step), 0.11);
    else if (effect === "fall") play(0, up(7 - (step % 6)), 0.3, LOUD * 0.6, up(0) / 2);
    else if (effect === "power") [0, 2, 4, 7].forEach((n, i) => play(i * 0.06, up(n), 0.18));
    else if (effect === "ceiling") play(0, BASE / 3, 0.4, LOUD * 1.4, BASE / 5);
    else if (effect === "danger") [0, 0.18].forEach((offset) => play(offset, BASE * 1.5, 0.1, LOUD * 0.7, BASE * 1.5));
    else if (effect === "over") [4, 2, 1, 0].forEach((n, i) => play(i * 0.2, up(n) / 2, 0.4, LOUD, up(n) / 2));
    else [0, 2, 4, 5, 7, 5, 7].forEach((n, i) => play(i * 0.11, up(n), 0.3));
}

export const barSeconds = () => BAR;

export function playBar(to: Out, bar: number, at: number) {
    const chord = CHORDS[bar % CHORDS.length];
    const each = BAR / STEPS.length;
    const soft = 0.06;
    const root = BASE / 2;
    tone(to, at, note(root, chord[0] - 12), BAR * 0.9, soft * 2.2);
    STEPS.forEach((index, i) => tone(to, at + i * each, note(root, chord[index]), each * 0.95, soft));
    // A higher call every other round of the chords.
    if (bar % 8 >= 4) tone(to, at + each, note(BASE, chord[2 - (bar % 3)]), BAR * 0.5, soft * 0.8);
}
