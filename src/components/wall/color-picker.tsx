"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { useStored } from "@/lib/ui/use-stored";
import { COLOR_NAMES, type WallView } from "@/lib/wall/game";
import { faceOf, nameOf } from "./board";

type Send = (action: object) => Promise<void>;
const KEY = "quizmaster.wall-color";

// Asks for the colour picked last time, once, as soon as this phone has its seat.
export function useRememberedColor(view: WallView | null, send: Send) {
    const [color] = useStored(KEY, -1);
    const asked = useRef(false);
    useEffect(() => {
        if (asked.current || !view?.you) return;
        asked.current = true;
        if (color >= 0 && view.game?.phase !== "moving") void send({ type: "color", color });
    }, [view, color, send]);
}

export function ColorSwatches(props: {
    picked: number;
    // Who has picked a colour and so keeps it.
    taken?: Record<number, string>;
    onPick: (color: number) => void;
}) {
    return (
        <div className="wall-colors" role="group" aria-label="Deine Farbe">
            <span>Farbe</span>
            {COLOR_NAMES.map((name, color) => {
                const owner = props.taken?.[color];
                return (
                    <button
                        key={name}
                        type="button"
                        style={{ "--face": faceOf(color) } as CSSProperties}
                        aria-label={owner ? `${name}, vergeben an ${owner}` : name}
                        aria-pressed={props.picked === color}
                        disabled={Boolean(owner)}
                        onClick={() => props.onPick(color)}
                    >
                        {owner?.slice(0, 1).toUpperCase()}
                    </button>
                );
            })}
        </div>
    );
}

export function ColorPicker({ view, send }: { view: WallView; send: Send }) {
    const [, remember] = useStored(KEY, -1);
    const you = view.you!;
    const taken = Object.fromEntries(
        view.players
            .filter((p) => p.id !== you && p.color !== undefined && view.colors[p.id] === p.color)
            .map((p) => [p.color!, nameOf(view, p.id)]),
    );
    return (
        <ColorSwatches
            picked={view.colors[you]}
            taken={taken}
            onPick={(color) => {
                remember(color);
                void send({ type: "color", color });
            }}
        />
    );
}
