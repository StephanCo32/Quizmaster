"use client";

import { useCallback, useEffect, useRef } from "react";
import { barSeconds, playBar, playEffect, SOUND_SET, type Effect } from "@/lib/blubb/sounds";
import { openAudio } from "@/lib/ui/audio";
import { useStored } from "./use-stored";

// Effects and music, switched separately. Nothing sounds before a tap has called `wake`.
export function useBlubbSounds(running: boolean) {
    const [effects, setEffects] = useStored("blubb.effects", 1);
    const [music, setMusic] = useStored("blubb.music", 1);
    // For trying out: which of the sound sets plays.
    const [set, setSet] = useStored("blubb.set", SOUND_SET);
    const audio = useRef<AudioContext | null>(null);

    const wake = useCallback(() => void openAudio(audio), []);
    const play = useCallback(
        (effect: Effect, delay = 0, step = 0) => {
            const context = audio.current;
            if (!effects || !context) return;
            playEffect({ context, out: context.destination }, effect, context.currentTime + delay, step, set);
        },
        [effects, set],
    );

    // Bars are written a little ahead of time.
    const playing = running && music === 1;
    useEffect(() => {
        const context = audio.current;
        if (!playing || !context) return;
        const out = context.createGain();
        out.gain.value = 0.7;
        out.connect(context.destination);
        let bar = 0;
        let at = context.currentTime + 0.1;
        const write = () => {
            // A tab that slept does not play what it missed.
            at = Math.max(at, context.currentTime);
            while (at < context.currentTime + 1) {
                playBar({ context, out }, bar++, at, set);
                at += barSeconds(set);
            }
        };
        write();
        const timer = setInterval(write, 250);
        return () => {
            clearInterval(timer);
            out.disconnect();
        };
    }, [playing, set]);

    return {
        wake,
        play,
        effects: effects === 1,
        music: music === 1,
        set,
        // Choosing a set plays one of its sounds at once.
        chooseSet: (next: number) => {
            const context = openAudio(audio);
            setSet(next);
            if (effects) playEffect({ context, out: context.destination }, "power", context.currentTime, 0, next);
        },
        toggleEffects: () => {
            wake();
            setEffects(effects ? 0 : 1);
        },
        toggleMusic: () => {
            wake();
            setMusic(music ? 0 : 1);
        },
    };
}
