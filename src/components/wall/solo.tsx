"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { usePlayerName } from "@/lib/ui/use-player-name";
import { useStayAwake } from "@/lib/ui/use-stay-awake";
import { computerAction, LEVELS, type Level } from "@/lib/wall/computer";
import {
    applyHostAction,
    applyPlayerAction,
    createWallState,
    playerActionSchema,
    toWallView,
    type WallState,
} from "@/lib/wall/game";
import { useStored } from "@/lib/ui/use-stored";
import { ColorSwatches } from "./color-picker";
import { PhoneGame } from "./phone";
import { Greeting } from "./greeting";
import { useWallSounds } from "./use-sounds";

const YOU = "you";
const COMPUTER = "computer";
// The computer is done at once; the wait lets the player see what happened and breathe.
const THINKING_MS = { placing: [2000, 4000], moving: [3000, 6000] } as const;

// No clock and no server: the whole round lives on this one phone.
function newRound(you: string, color: number): WallState {
    let state = createWallState({ seconds: 0 });
    for (const [token, name] of [
        [YOU, you],
        [COMPUTER, "Computer"],
    ])
        state = applyPlayerAction(state, token, { type: "join", name }, 0, () => token);
    if (color >= 0) state = applyPlayerAction(state, YOU, { type: "color", color }, 0, () => YOU);
    return applyHostAction(state, { type: "new", game: 0 }, 0);
}

export function SoloWall() {
    const [level, setLevel] = useState<Level | null>(null);
    const [state, setState] = useState<WallState | null>(null);
    const [color, setColor] = useStored("quizmaster.wall-color", -1);
    const { name, type: setName, remember } = usePlayerName();
    const typed = name.trim();
    // The computer has its name already.
    const ready = typed !== "" && typed.toLowerCase() !== "computer";
    const [greetings, setGreetings] = useStored("quizmaster.wall-greetings", 0);
    const [greeted, setGreeted] = useState(false);
    useStayAwake(() => undefined);
    const view = state ? toWallView(0, state, 0, YOU) : null;
    const sound = useWallSounds(view, null);

    const send = useCallback(async (action: object) => {
        const parsed = playerActionSchema.parse(action);
        setState((now) => now && applyPlayerAction(now, YOU, parsed, 0, () => YOU));
    }, []);

    const game = state?.game;
    const waiting = Boolean(game && game.phase !== "over" && game.turn.playerId === COMPUTER);
    useEffect(() => {
        if (!waiting || !state || !level) return;
        const [least, most] = THINKING_MS[state.game!.phase === "placing" ? "placing" : "moving"];
        const wait = least + Math.random() * (most - least);
        const started = Date.now();
        // First the board is drawn, then the computer thinks; its thinking counts towards the wait.
        let timer = window.setTimeout(() => {
            const action = computerAction(state, level);
            timer = window.setTimeout(
                () => setState(applyPlayerAction(state, COMPUTER, action, 0, () => COMPUTER)),
                Math.max(0, wait - (Date.now() - started)),
            );
        }, 300);
        return () => window.clearTimeout(timer);
    }, [waiting, state, level]);

    if (!view || !game)
        return (
            <main className="wall-phone" lang="de">
                <h1>Gegen den Computer</h1>
                <label className="wall-name">
                    Dein Name
                    <input maxLength={30} value={name} onChange={(event) => setName(event.target.value)} />
                </label>
                <p>Wie stark soll er spielen? 1 ist ganz leicht, 10 am stärksten.</p>
                <div className="wall-levels" role="group" aria-label="Stufe">
                    {LEVELS.map((choice) => (
                        <button
                            key={choice}
                            type="button"
                            disabled={!ready}
                            onClick={() => {
                                remember();
                                setGreeted(false);
                                setLevel(choice);
                                setState(newRound(typed, color));
                            }}
                        >
                            {choice}
                        </button>
                    ))}
                </div>
                <ColorSwatches picked={color < 0 ? 0 : color} onPick={setColor} />
                <Link className="back-link" href="/">
                    Zur Startseite
                </Link>
            </main>
        );

    return (
        <PhoneGame view={view} name={`${typed} · Stufe ${level}`} left={null} sound={sound} send={send}>
            {game.phase === "over" && (
                <button
                    className="broadcast-action"
                    type="button"
                    onClick={() => {
                        setGreeted(false);
                        void send({ type: "again", game: game.number });
                    }}
                >
                    Noch eine Runde
                </button>
            )}
            {game.phase === "over" && (
                <button className="wall-invite" type="button" onClick={() => setState(null)}>
                    Andere Stufe
                </button>
            )}
            <Link className="back-link" href="/">
                Zur Startseite
            </Link>
            {game.phase === "over" && !greeted && (
                <Greeting
                    name={typed}
                    shown={greetings}
                    onClose={() => {
                        setGreeted(true);
                        setGreetings(greetings + 1);
                    }}
                />
            )}
        </PhoneGame>
    );
}
