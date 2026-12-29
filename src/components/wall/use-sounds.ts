"use client";

import { openAudio } from "@/lib/ui/audio";
import { useSoundSwitch } from "@/lib/ui/use-sound-switch";
import { useEffect, useRef } from "react";
import { BAR_SECONDS, playBar, playEffect, type Effect } from "@/lib/wall/sounds";
import type { WallView } from "@/lib/wall/game";

// Effects and, on the shared screen, music. Browsers only allow sound after a click.
export function useWallSounds(view: WallView | null, left: number | null) {
    const audio = useRef<AudioContext | null>(null);
    const game = view?.game ?? null;
    const over = game?.phase === "over";

    const context = () => openAudio(audio);
    const effectSwitch = useSoundSwitch("quizmaster.effects", context);
    const musicSwitch = useSoundSwitch("quizmaster.music", context);
    const effects = effectSwitch.enabled;
    const music = musicSwitch.enabled;
    const play = (effect: Effect, delay = 0) => {
        const ctx = audio.current;
        if (effects && ctx) playEffect({ context: ctx, out: ctx.destination }, effect, ctx.currentTime + delay);
    };

    // What the last turn did, once each.
    const step = game ? `${game.number}:${game.turn.number}:${over}` : "";
    const before = useRef(step);
    useEffect(() => {
        const changed = before.current !== "" && before.current !== step;
        before.current = step;
        if (!changed || !game) return;
        const last = game.last;
        if (last) {
            if (last.broke) play("break");
            play(last.wall ? "wall" : "place", last.broke ? 0.45 : 0);
        }
        if (game.phase === "over") {
            if (!game.aborted) play("win", 0.5);
        } else if (view?.you && game.turn.playerId === view.you) play("turn", 0.5);
    }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

    const seconds = left === null ? null : Math.ceil(left / 1000);
    useEffect(() => {
        if (seconds !== null && seconds > 0 && seconds <= 5 && !over) play("tick");
    }, [seconds]); // eslint-disable-line react-hooks/exhaustive-deps

    // Bars are written a little ahead of time; the music rests once a game is over.
    const playing = music && !over;
    useEffect(() => {
        const ctx = audio.current;
        if (!playing || !ctx) return;
        const out = ctx.createGain();
        out.gain.value = 0.7;
        out.connect(ctx.destination);
        let bar = 0;
        let at = ctx.currentTime + 0.1;
        const write = () => {
            // A tab that slept does not play what it missed.
            at = Math.max(at, ctx.currentTime);
            while (at < ctx.currentTime + 1) {
                playBar({ context: ctx, out }, bar++, at);
                at += BAR_SECONDS;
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
        effects: {
            enabled: effects,
            toggle: () => {
                if (!effects) {
                    const ctx = context();
                    playEffect({ context: ctx, out: ctx.destination }, "turn", ctx.currentTime);
                }
                effectSwitch.toggle();
            },
        },
        music: musicSwitch,
    };
}
