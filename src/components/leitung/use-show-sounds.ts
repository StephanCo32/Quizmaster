"use client";

import { openAudio } from "@/lib/ui/audio";
import { useEffect, useRef } from "react";
import { ringPhone } from "./ring-phone";
import { ownSounds, type SoundSlot } from "./sound-store";
import { useSoundSwitch } from "@/lib/ui/use-sound-switch";

// frequency, start, length, wave
type Note = [number, number, number, OscillatorType?];

// The built-in sounds are made on the spot, so there are no audio files to ship.
const BUILT_IN: Record<Exclude<SoundSlot, "call">, Note[]> = {
    topic: [
        [392, 0, 0.15, "triangle"],
        [523, 0.15, 0.15, "triangle"],
        [659, 0.3, 0.15, "triangle"],
        [784, 0.45, 0.4, "triangle"],
    ],
    // A cash register: two clicks and a bell.
    right: [
        [180, 0, 0.04, "square"],
        [240, 0.08, 0.04, "square"],
        [1568, 0.18, 0.7],
        [2093, 0.18, 0.7],
    ],
    wrong: [
        [110, 0, 0.7, "sawtooth"],
        [116, 0, 0.7, "sawtooth"],
    ],
    hint: [
        [1319, 0, 0.2],
        [1760, 0.12, 0.35],
    ],
    end: [
        [523, 0, 0.5],
        [659, 0.12, 0.5],
        [784, 0.24, 0.8],
    ],
};

const builtIn = (context: AudioContext, slot: SoundSlot) =>
    slot === "call" ? ringPhone(context) : synthesize(context, BUILT_IN[slot]);

function synthesize(context: AudioContext, notes: Note[]) {
    for (const [frequency, delay, seconds, wave = "sine"] of notes) {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        const start = context.currentTime + delay;
        oscillator.type = wave;
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(wave === "sine" || wave === "triangle" ? 0.2 : 0.08, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
        oscillator.connect(gain).connect(context.destination);
        oscillator.start(start);
        oscillator.stop(start + seconds);
    }
}

// Each number only ever grows while something happens; a rise plays its sound.
export function useShowSounds(counts: Record<SoundSlot, number>) {
    const audio = useRef<AudioContext | null>(null);
    const before = useRef(counts);

    async function play(slot: SoundSlot) {
        const context = audio.current;
        if (!context) return;
        try {
            const own = await ownSounds(slot);
            const chosen = own[Math.floor(Math.random() * own.length)];
            if (!chosen) return builtIn(context, slot);
            const source = context.createBufferSource();
            source.buffer = await context.decodeAudioData(await chosen.data.arrayBuffer());
            source.connect(context.destination);
            source.start();
        } catch {
            // A file the browser cannot read, or no storage: the built-in sound instead.
            builtIn(context, slot);
        }
    }

    const { enabled, toggle: flip } = useSoundSwitch("quizmaster.effects", () => openAudio(audio));
    function toggle() {
        if (!enabled) {
            synthesize(openAudio(audio), [[660, 0, 0.2]]);
        }
        flip();
    }

    useEffect(() => {
        const last = before.current;
        before.current = counts;
        if (!enabled) return;
        for (const slot of Object.keys(counts) as SoundSlot[]) if (counts[slot] > last[slot]) void play(slot);
    });

    return { enabled, toggle };
}
