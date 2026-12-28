"use client";

import { Confetti } from "@/components/ui/confetti";
import { ScreenControls } from "@/components/ui/screen-controls";
import type { WallView } from "@/lib/wall/game";
import { useGameSounds } from "@/lib/ui/use-game-sounds";
import { Board, clockText, headline, Standing } from "./board";
import { useWall } from "./use-wall";

export function WallScreen({ gameId, initial }: { gameId: string; initial: WallView }) {
    const { view, left } = useWall({ gameId, url: `/api/revier/screen/${gameId}`, initial });
    const screen = view ?? initial;
    const game = screen.game;
    // A tone for every turn; the last seconds tick.
    const sound = useGameSounds(
        left === null ? null : Math.ceil(left / 1000),
        game?.phase === "over",
        game ? game.number * 1000 + game.turn.number : 0,
    );
    if (!game) return null;
    return (
        <main className="wall-screen" lang="de">
            <Board view={screen} />
            <div className="wall-screen-side">
                <header>
                    <span>Revier</span>
                    <span>
                        {left !== null && clockText(left)}
                        {game.turn.pausedLeft !== null && " · Pause"}
                    </span>
                </header>
                <div role="status">
                    <h1>{headline(screen)}</h1>
                </div>
                <Standing view={screen} />
                <p>
                    Eine Figur höchstens 2 Felder ziehen, dann eine Mauer daneben bauen. Wer am Ende das größte Gebiet
                    für sich hat, gewinnt.
                </p>
                {game.phase === "over" && !game.aborted && <Confetti />}
                <ScreenControls
                    sound={sound}
                    labels={{ soundOn: "Ton an", soundOff: "Ton aus", fullscreen: "Vollbild" }}
                />
            </div>
        </main>
    );
}
