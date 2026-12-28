"use client";

import { Confetti } from "@/components/ui/confetti";
import { QrCode } from "@/components/ui/join-qr";
import { ScreenControls } from "@/components/ui/screen-controls";
import type { WallView } from "@/lib/wall/game";
import { Board, clockText, headline, LastTurn, Standing } from "./board";
import { useWallSounds } from "./use-sounds";
import { useWall } from "./use-wall";

export function WallScreen(props: { gameId: string; initial: WallView; code?: string | null }) {
    const { gameId, initial, code } = props;
    const { view, left } = useWall({ gameId, url: `/api/wall/screen/${gameId}`, initial });
    const screen = view ?? initial;
    const game = screen.game;
    const sound = useWallSounds(screen, left);
    if (screen.closed)
        return (
            <main className="wall-screen" lang="de">
                <div className="wall-screen-side">
                    <h1>Die Runde ist beendet.</h1>
                </div>
            </main>
        );
    // A round without a Host has not begun yet.
    if (!game)
        return (
            <main className="wall-screen" lang="de">
                <div className="wall-screen-side">
                    <h1>Wall Go</h1>
                    {code && <QrCode path={`/wall/${code}`} label="QR-Code zum Mitspielen" caption={`Code ${code}`} />}
                    <p>Gleich geht’s los: {screen.players.map((p) => p.name).join(", ")}</p>
                </div>
            </main>
        );
    return (
        <main className="wall-screen" lang="de">
            <Board view={screen} />
            <div className="wall-screen-side">
                <header>
                    <span>Wall Go</span>
                    <span>
                        {left !== null && clockText(left)}
                        {game.turn.pausedLeft !== null && " · Pause"}
                    </span>
                </header>
                <div role="status">
                    <h1>{headline(screen)}</h1>
                </div>
                <LastTurn view={screen} />
                <Standing view={screen} />
                <p>
                    Eine Figur höchstens 2 Felder ziehen, dann eine Mauer daneben bauen. Wer am Ende das größte Gebiet
                    für sich hat, gewinnt.
                </p>
                {game.phase === "over" && !game.aborted && <Confetti />}
                <span className="screen-controls">
                    <button type="button" aria-pressed={sound.music.enabled} onClick={sound.music.toggle}>
                        {sound.music.enabled ? "Musik an" : "Musik aus"}
                    </button>
                    <ScreenControls
                        sound={sound.effects}
                        labels={{ soundOn: "Ton an", soundOff: "Ton aus", fullscreen: "Vollbild" }}
                    />
                </span>
            </div>
        </main>
    );
}
