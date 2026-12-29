"use client";

import { openAudio } from "@/lib/ui/audio";
import { useSoundSwitch } from "@/lib/ui/use-sound-switch";
import { useEffect, useRef } from "react";

// Short synthesised tones, so there are no audio files. Browsers only allow sound after a click.
// `step` counts things that appear one at a time: hints, revealed captions.
export function useGameSounds(secondsLeft: number | null, celebrate: boolean, step = 0) {
    const audio = useRef<AudioContext | null>(null);
    const wasShown = useRef(celebrate);
    const lastStep = useRef(step);

    function tone(frequency: number, seconds: number, delay = 0) {
        const context = audio.current;
        if (!context) return;
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        const start = context.currentTime + delay;
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(0.2, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
        oscillator.connect(gain).connect(context.destination);
        oscillator.start(start);
        oscillator.stop(start + seconds);
    }

    const { enabled, toggle: flip } = useSoundSwitch("quizmaster.effects", () => openAudio(audio));
    function toggle() {
        if (!enabled) {
            openAudio(audio);
            tone(660, 0.2);
        }
        flip();
    }

    useEffect(() => {
        if (!enabled || secondsLeft === null) return;
        if (secondsLeft === 0) tone(220, 0.8);
        else if (secondsLeft <= 5) tone(880, 0.12);
    }, [secondsLeft]); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        if (enabled && celebrate && !wasShown.current)
            [523, 659, 784].forEach((frequency, index) => tone(frequency, 0.5, index * 0.12));
        wasShown.current = celebrate;
    }, [celebrate]); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        if (enabled && step > lastStep.current) tone(587, 0.18);
        lastStep.current = step;
    }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

    return { enabled, toggle };
}
