// Tiefenblubb's sounds and music are made on the spot: no audio files, nothing borrowed.
// Three sets to choose from; the game plays the one in SOUND_SET.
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

export const SETS = [
    {
        name: "1 · Wasser",
        about: "Weiche Tropfen und Blubbern, ruhige Musik",
        wave: "sine" as OscillatorType,
        // Every note slides upwards like a drop.
        slide: 1.6,
        base: 392,
        scale: [0, 2, 4, 7, 9, 12, 14, 16],
        music: {
            bar: 3.2,
            chords: [
                [0, 4, 7],
                [-3, 0, 4],
                [-7, -3, 0],
                [-5, -1, 2],
            ],
            steps: [0, 1, 2, 1],
            wave: "sine" as OscillatorType,
        },
    },
    {
        name: "2 · Glockenspiel",
        about: "Helle, klare Töne, verspielte Musik",
        wave: "triangle" as OscillatorType,
        slide: 1,
        base: 523,
        scale: [0, 4, 7, 11, 12, 16, 19, 23],
        music: {
            bar: 2.4,
            chords: [
                [0, 4, 7],
                [5, 9, 12],
                [2, 5, 9],
                [7, 11, 14],
            ],
            steps: [0, 2, 1, 2, 0, 2, 1, 2],
            wave: "triangle" as OscillatorType,
        },
    },
    {
        name: "3 · Spielautomat",
        about: "Kurze Retro-Piepser, flotte Musik",
        wave: "square" as OscillatorType,
        slide: 1,
        base: 440,
        scale: [0, 3, 5, 7, 10, 12, 15, 17],
        music: {
            bar: 1.8,
            chords: [
                [0, 3, 7],
                [-2, 2, 5],
                [-4, 0, 3],
                [-2, 2, 5],
            ],
            steps: [0, 1, 2, 1, 0, 1, 2, 1],
            wave: "square" as OscillatorType,
        },
    },
];
export const SOUND_SET = 0;

const note = (base: number, semitones: number) => base * 2 ** (semitones / 12);

// `step` is how far into a chain or a group of bubbles this sound is: it climbs.
export function playEffect(to: Out, effect: Effect, at: number, step = 0, set = SOUND_SET) {
    const { base, scale, slide, wave } = SETS[set];
    const loud = wave === "square" ? 0.07 : 0.2;
    const up = (i: number) => note(base, scale[Math.min(i, scale.length - 1)]);
    const play = (offset: number, frequency: number, seconds: number, volume = loud, to2 = frequency * slide) =>
        tone(to, at + offset, frequency, seconds, volume, wave, to2);
    if (effect === "shot") play(0, base / 2, 0.14, loud, base);
    else if (effect === "stick") play(0, base * 0.6, 0.07, loud * 0.6);
    else if (effect === "pop") play(0, up(step), 0.11);
    else if (effect === "fall") play(0, up(7 - (step % 6)), 0.3, loud * 0.6, up(0) / 2);
    else if (effect === "power") [0, 2, 4, 7].forEach((n, i) => play(i * 0.06, up(n), 0.18));
    else if (effect === "ceiling") play(0, base / 3, 0.4, loud * 1.4, base / 5);
    else if (effect === "danger") [0, 0.18].forEach((offset) => play(offset, base * 1.5, 0.1, loud * 0.7, base * 1.5));
    else if (effect === "over") [4, 2, 1, 0].forEach((n, i) => play(i * 0.2, up(n) / 2, 0.4, loud, up(n) / 2));
    else [0, 2, 4, 5, 7, 5, 7].forEach((n, i) => play(i * 0.11, up(n), 0.3));
}

export const barSeconds = (set = SOUND_SET) => SETS[set].music.bar;

export function playBar(to: Out, bar: number, at: number, set = SOUND_SET) {
    const { base, music } = SETS[set];
    const chord = music.chords[bar % music.chords.length];
    const each = music.bar / music.steps.length;
    const soft = music.wave === "square" ? 0.018 : 0.06;
    const root = base / 2;
    tone(to, at, note(root, chord[0] - 12), music.bar * 0.9, soft * 2.2);
    music.steps.forEach((index, i) => tone(to, at + i * each, note(root, chord[index]), each * 0.95, soft, music.wave));
    // A higher call every other round of the chords.
    if (bar % 8 >= 4) tone(to, at + each, note(base, chord[2 - (bar % 3)]), music.bar * 0.5, soft * 0.8);
}
