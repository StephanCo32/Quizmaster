"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { usePlayerName } from "@/lib/ui/use-player-name";
import { useStayAwake } from "@/lib/ui/use-stay-awake";
import { LEVELS, MASTER_LEVELS, type Level } from "@/lib/wall/computer";
import {
    applyHostAction,
    applyPlayerAction,
    createWallState,
    playerActionSchema,
    toWallView,
    winners,
    type WallState,
} from "@/lib/wall/game";
import { think } from "@/lib/wall/think";
import { useStored } from "@/lib/ui/use-stored";
import { ColorSwatches } from "./color-picker";
import { PhoneGame } from "./phone";
import { GreetingAfterGame } from "./greeting";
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
    useStayAwake(() => undefined);
    const view = state ? toWallView(0, state, 0, YOU) : null;
    const sound = useWallSounds(view, null);

    const send = useCallback(async (action: object) => {
        const parsed = playerActionSchema.parse(action);
        setState((now) => now && applyPlayerAction(now, YOU, parsed, 0, () => YOU));
    }, []);

    const game = state?.game;
    // Which levels were beaten on this phone, one bit for each.
    const [beaten, setBeaten] = useStored("quizmaster.wall-beaten", 0);
    const isBeaten = (choice: Level) => Boolean(beaten & (1 << choice));
    const all = [...LEVELS, ...MASTER_LEVELS];
    const record = all.findLast(isBeaten);
    const next = record === undefined ? undefined : all[all.indexOf(record) + 1];
    useEffect(() => {
        if (!state?.game || state.game.phase !== "over" || !level || beaten & (1 << level)) return;
        // Only a win of one's own counts, not a draw.
        const won = winners(state.players, state.game);
        if (won.length === 1 && won[0] === YOU) setBeaten(beaten | (1 << level));
    }, [state, level, beaten, setBeaten]);
    const waiting = Boolean(game && game.phase !== "over" && game.turn.playerId === COMPUTER);
    useEffect(() => {
        if (!waiting || !state || !level) return;
        const [least, most] = THINKING_MS[state.game!.phase === "placing" ? "placing" : "moving"];
        const wait = least + Math.random() * (most - least);
        const started = Date.now();
        let gone = false;
        let timer = 0;
        // Its thinking counts towards the wait.
        void think(state, level).then((action) => {
            if (gone) return;
            timer = window.setTimeout(
                () => setState(applyPlayerAction(state, COMPUTER, action, 0, () => COMPUTER)),
                Math.max(0, wait - (Date.now() - started)),
            );
        });
        return () => {
            gone = true;
            window.clearTimeout(timer);
        };
    }, [waiting, state, level]);

    const levelButton = (choice: Level) => (
        <button
            key={choice}
            type="button"
            disabled={!ready}
            className={isBeaten(choice) ? "beaten" : choice === next ? "next" : undefined}
            aria-label={isBeaten(choice) ? `${choice}, besiegt` : undefined}
            onClick={() => {
                remember();
                setLevel(choice);
                setState(newRound(typed, color));
            }}
        >
            {choice}
            {isBeaten(choice) && <small> ✓</small>}
        </button>
    );

    if (!view || !game)
        return (
            <main className="wall-phone wall-solo" lang="de">
                <h1>Gegen den Computer</h1>
                <label className="wall-name">
                    Dein Name
                    <input maxLength={30} value={name} onChange={(event) => setName(event.target.value)} />
                </label>
                {record !== undefined && (
                    <p className="wall-beaten">
                        <span>Besiegt</span>
                        <b>
                            {all.filter(isBeaten).length} von {all.length}
                        </b>
                    </p>
                )}
                <section className="wall-levels" aria-labelledby="wall-levels">
                    <h2 id="wall-levels">
                        Wie stark? <small>1 ist ganz leicht</small>
                    </h2>
                    <div>{LEVELS.map(levelButton)}</div>
                </section>
                <section className="wall-levels master" aria-labelledby="wall-master">
                    <h2 id="wall-master">
                        Meister <small>schaut weiter voraus</small>
                    </h2>
                    <div>{MASTER_LEVELS.map(levelButton)}</div>
                </section>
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
                    onClick={() => void send({ type: "again", game: game.number })}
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
            <GreetingAfterGame name={typed} game={game.number} over={game.phase === "over"} />
        </PhoneGame>
    );
}
