"use client";

import { openAudio } from "@/lib/ui/audio";
import { Volume2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { CeremonyData } from "@/lib/evening";

// C E G, then the high C to finish.
const FANFARE = [
    [523, 0, 0.3],
    [659, 0.18, 0.3],
    [784, 0.36, 0.3],
    [1047, 0.6, 1],
];

function play(context: AudioContext) {
    for (const [frequency, delay, seconds] of FANFARE) {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        const start = context.currentTime + delay;
        oscillator.type = "triangle";
        oscillator.frequency.value = frequency;
        gain.gain.setValueAtTime(0.25, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
        oscillator.connect(gain).connect(context.destination);
        oscillator.start(start);
        oscillator.stop(start + seconds);
    }
}

// The end of the evening: third, second, then the winner step onto the podium.
export function Ceremony({ data, sound = false }: { data: CeremonyData; sound?: boolean }) {
    const audio = useRef<AudioContext | null>(null);
    const [needsTap, setNeedsTap] = useState(false);
    const top = data.rows.filter((row) => row.place <= 3).slice(0, 5);
    // The winner stands in the middle: the others go left and right in turn.
    const podium = [...top.filter((_, i) => i % 2 === 1).reverse(), ...top.filter((_, i) => i % 2 === 0)];
    const others = data.rows.filter((row) => !top.includes(row));
    const winners = data.rows.filter((row) => row.place === 1).map((row) => row.name);

    function fanfare() {
        const context = openAudio(audio);
        void context.resume().then(() => play(context));
        setNeedsTap(false);
    }

    // Browsers may refuse sound until somebody has clicked; then a button asks for that click.
    useEffect(() => {
        if (!sound || data.rows.length === 0) return;
        const timer = window.setTimeout(() => {
            const context = (audio.current ??= new AudioContext());
            if (context.state === "running") play(context);
            else setNeedsTap(true);
        }, 2400);
        return () => window.clearTimeout(timer);
    }, [sound, data.rows.length]);

    return (
        <main className="ceremony" lang="de">
            <span className="broadcast-kicker">Siegerehrung</span>
            <h1>
                {data.rows.length === 0
                    ? "Heute wurde noch nichts gespielt"
                    : `${winners.join(" & ")} ${winners.length > 1 ? "gewinnen" : "gewinnt"} den Abend!`}
            </h1>
            <ol className="ceremony-podium" aria-label="Podest">
                {podium.map((row) => (
                    <li key={row.name} className={`ceremony-place-${row.place}`}>
                        <b>{row.name}</b>
                        <div>
                            <strong>{row.place}</strong>
                            <span>
                                {row.beaten} {row.beaten === 1 ? "Punkt" : "Punkte"}
                            </span>
                        </div>
                    </li>
                ))}
            </ol>
            {others.length > 0 && (
                <ol className="ceremony-others" aria-label="Weitere Plätze">
                    {others.map((row) => (
                        <li key={row.name}>
                            {row.place}. {row.name} · {row.beaten}
                        </li>
                    ))}
                </ol>
            )}
            {data.titles.length > 0 && (
                <ul className="ceremony-titles" aria-label="Titel">
                    {data.titles.map((title) => (
                        <li key={title.title}>
                            <span>{title.title}</span>
                            <b>{title.names.join(" & ")}</b>
                        </li>
                    ))}
                </ul>
            )}
            {needsTap && (
                <button className="back-link" type="button" onClick={fanfare}>
                    <Volume2 aria-hidden="true" /> Fanfare abspielen
                </button>
            )}
        </main>
    );
}
