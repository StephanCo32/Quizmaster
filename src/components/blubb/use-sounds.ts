"use client";

import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import { barSeconds, playBar, playEffect, type Effect } from "@/lib/blubb/sounds";
import { openAudio } from "@/lib/ui/audio";
import { useStored } from "@/lib/ui/use-stored";

// Whether this tab is the one being looked at: behind another tab or window it keeps quiet.
const inFront = () => document.visibilityState === "visible" && document.hasFocus();
const watchFront = (listener: () => void) => {
    const events = ["focus", "blur"] as const;
    for (const event of events) window.addEventListener(event, listener);
    document.addEventListener("visibilitychange", listener);
    return () => {
        for (const event of events) window.removeEventListener(event, listener);
        document.removeEventListener("visibilitychange", listener);
    };
};

// Effects and music, switched separately. Nothing sounds before a tap has called `wake`.
export function useBlubbSounds(running: boolean) {
    const [effects, setEffects] = useStored("blubb.effects", 1);
    const [music, setMusic] = useStored("blubb.music", 1);
    const audio = useRef<AudioContext | null>(null);

    const front = useSyncExternalStore(watchFront, inFront, () => true);
    // Stops even the notes that are already on their way, and lets them go on afterwards.
    useEffect(() => {
        const context = audio.current;
        if (context) void (front ? context.resume() : context.suspend()).catch(() => undefined);
    }, [front]);

    const wake = useCallback(() => void openAudio(audio), []);
    const play = useCallback(
        (effect: Effect, delay = 0, step = 0) => {
            const context = audio.current;
            if (!effects || !front || !context) return;
            playEffect({ context, out: context.destination }, effect, context.currentTime + delay, step);
        },
        [effects, front],
    );

    // Bars are written a little ahead of time.
    const playing = running && front && music === 1;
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
                playBar({ context, out }, bar++, at);
                at += barSeconds();
            }
        };
        write();
        const timer = setInterval(write, 250);
        return () => {
            clearInterval(timer);
            out.disconnect();
        };
    }, [playing]);

    return {
        wake,
        play,
        effects: effects === 1,
        music: music === 1,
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
