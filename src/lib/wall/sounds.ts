// Wall Go's sounds and its music are made on the spot: no audio files, and nothing borrowed from anybody.
type Out = { context: BaseAudioContext; out: AudioNode };

function tone(
    { context, out }: Out,
    at: number,
    frequency: number,
    seconds: number,
    volume: number,
    wave: OscillatorType = "sine",
    fallTo = frequency,
) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = wave;
    oscillator.frequency.setValueAtTime(frequency, at);
    oscillator.frequency.exponentialRampToValueAtTime(fallTo, at + seconds);
    gain.gain.setValueAtTime(0.001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, at + seconds);
    oscillator.connect(gain).connect(out);
    oscillator.start(at);
    oscillator.stop(at + seconds + 0.05);
}

// A short rush of noise through a filter: something breaking, or the tick of the music.
function noise({ context, out }: Out, at: number, seconds: number, frequency: number, volume: number) {
    const length = Math.ceil(context.sampleRate * seconds);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 2;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    source.buffer = buffer;
    filter.type = "bandpass";
    filter.frequency.value = frequency;
    filter.Q.value = 1.2;
    gain.gain.value = volume;
    source.connect(filter).connect(gain).connect(out);
    source.start(at);
}

export type Effect = "place" | "wall" | "break" | "turn" | "tick" | "win";

export function playEffect(to: Out, effect: Effect, at: number) {
    const blips = (frequencies: number[], step: number) =>
        frequencies.forEach((frequency, i) => tone(to, at + i * step, frequency, step * 1.4, 0.12, "square"));
    if (effect === "place") blips([523, 1047], 0.05);
    else if (effect === "wall") {
        blips([330, 247, 165], 0.06);
        noise(to, at + 0.18, 0.05, 3000, 0.4);
    } else if (effect === "break") {
        tone(to, at, 900, 0.5, 0.18, "sawtooth", 60);
        noise(to, at, 0.45, 1200, 0.9);
    } else if (effect === "turn") blips([659, 784, 988], 0.09);
    else if (effect === "tick") blips([1319], 0.06);
    else [294, 370, 440, 587].forEach((frequency, i) => tone(to, at + i * 0.14, frequency, 0.8, 0.22, "triangle"));
}

// The music: a slow heartbeat, a plucked figure and a high call over four chords in D minor.
export const BAR_SECONDS = 2.4;
const CHORDS = [
    { bass: 73.42, notes: [146.83, 174.61, 220] },
    { bass: 73.42, notes: [146.83, 174.61, 233.08] },
    { bass: 58.27, notes: [116.54, 146.83, 174.61] },
    { bass: 55, notes: [110, 138.59, 164.81] },
];
const PLUCKS = [0, 1, 2, 1, 0, 1, 2, 1];
const CALL = [587.33, 0, 554.37, 0, 466.16, 440, 0, 0];

export function playBar(to: Out, bar: number, at: number) {
    const chord = CHORDS[bar % CHORDS.length];
    const beat = BAR_SECONDS / 4;
    for (let i = 0; i < 4; i++) {
        tone(to, at + i * beat, chord.bass * 1.6, 0.28, 0.32, "sine", chord.bass);
        tone(to, at + i * beat + 0.16, chord.bass * 1.4, 0.2, 0.16, "sine", chord.bass);
        noise(to, at + (i + 0.5) * beat, 0.025, 7000, 0.12);
    }
    PLUCKS.forEach((note, i) => tone(to, at + (i * beat) / 2, chord.notes[note] * 2, 0.22, 0.07, "triangle"));
    for (const note of chord.notes) tone(to, at, note, BAR_SECONDS, 0.025, "sawtooth");
    // The call comes every other round of the four chords.
    if (bar % 8 >= 4) {
        const note = CALL[(bar % 4) * 2];
        const second = CALL[(bar % 4) * 2 + 1];
        if (note) tone(to, at, note, beat * 1.8, 0.08);
        if (second) tone(to, at + beat * 2, second, beat * 1.8, 0.08);
    }
}
