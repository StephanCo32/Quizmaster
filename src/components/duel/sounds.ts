"use client";

import { useEffect, useRef, useState } from "react";

// Short synthesised tones, so there are no audio files. Browsers only allow sound after a click.
export function useDuelSounds(secondsLeft: number | null, answerShown: boolean) {
    const [enabled, setEnabled] = useState(false);
    const audio = useRef<AudioContext | null>(null);
    const wasShown = useRef(answerShown);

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

    function toggle() {
        if (!enabled) {
            audio.current ??= new AudioContext();
            void audio.current.resume();
            tone(660, 0.2);
        }
        setEnabled(!enabled);
    }

    useEffect(() => {
        if (!enabled || secondsLeft === null) return;
        if (secondsLeft === 0) tone(220, 0.8);
        else if (secondsLeft <= 5) tone(880, 0.12);
    }, [secondsLeft]); // eslint-disable-line react-hooks/exhaustive-deps

    useEffect(() => {
        if (enabled && answerShown && !wasShown.current) [523, 659, 784].forEach((frequency, index) => tone(frequency, 0.5, index * 0.12));
        wasShown.current = answerShown;
    }, [answerShown]); // eslint-disable-line react-hooks/exhaustive-deps

    return { enabled, toggle };
}
