"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Confetti } from "@/components/ui/confetti";
import { ScreenControls } from "@/components/ui/screen-controls";
import { useTicking, useTimeView } from "@/lib/realtime/use-time-view";
import { useRefetchAt } from "@/lib/realtime/use-refetch-at";
import { winners, type RangeleiScreen } from "@/lib/rangelei/game";
import { useGameSounds } from "@/lib/ui/use-game-sounds";
import { useStayAwake } from "@/lib/ui/use-stay-awake";
import { clockText, headline, hearts, Ladder } from "./parts";

// The show is drawn once at 1280×720 and scaled to whatever the screen is.
function useStageScale() {
    const [scale, setScale] = useState(1);
    useEffect(() => {
        const fit = () => setScale(Math.min(window.innerWidth / 1280, window.innerHeight / 720));
        fit();
        window.addEventListener("resize", fit);
        return () => window.removeEventListener("resize", fit);
    }, []);
    return scale;
}

// Columns first; a ranking that is still too long is drawn smaller until all of it is on the screen.
function useShrinkToFit() {
    const board = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => {
        const ladder = board.current?.querySelector<HTMLElement>(".rank-ladder");
        if (!ladder) return;
        let zoom = 1;
        ladder.style.zoom = "1";
        while (ladder.scrollHeight > ladder.clientHeight && zoom > 0.4) {
            zoom -= 0.05;
            ladder.style.zoom = String(zoom);
        }
    });
    return board;
}

export function RangeleiScreenView({ gameId, initial }: { gameId: string; initial: RangeleiScreen }) {
    useStayAwake(() => undefined);
    const { view, refetch, serverNow } = useTimeView<RangeleiScreen>({
        gameId,
        url: `/api/rangelei/screen/${gameId}`,
        initial,
    });
    const screen = view ?? initial;
    const { round, players } = screen;
    const endsAt = round?.turn.endsAt ?? null;
    useRefetchAt(endsAt, refetch, serverNow);
    const now = useTicking(endsAt !== null, serverNow);
    const scale = useStageScale();
    const board = useShrinkToFit();
    const left = round?.turn.pausedLeft ?? (endsAt === null ? null : endsAt - (now || screen.serverNow));
    const best = round?.over ? winners(players) : null;
    // A tone when a turn is locked and when it is resolved; the last seconds tick.
    const sound = useGameSounds(
        left === null ? null : Math.ceil(left / 1000),
        Boolean(round?.over),
        round ? round.turn.number * 10 + (round.turn.locked ? 1 : 0) + (round.result ? 1 : 0) : 0,
    );
    // Long rankings move into more columns instead of running off the screen.
    const columns = !round ? 1 : round.ranking.length > 24 ? 3 : round.ranking.length > 12 ? 2 : 1;

    return (
        <main className="rank-screen" lang="de">
            <div className="rank-stage" style={{ transform: `translate(-50%, -50%) scale(${scale})` }}>
                <header>
                    <span>Rangelei</span>
                    <span>
                        {round
                            ? `Zug ${round.turn.number}${left !== null ? ` · ${clockText(left)}` : ""}${round.turn.pausedLeft !== null ? " · Pause" : ""}`
                            : `${players.length} Spieler`}
                    </span>
                </header>

                {!round ? (
                    <div className="rank-center">
                        <h1>Rangelei</h1>
                        <p>
                            Setzt reihum einen Eintrag an die richtige Stelle der Rangliste: darüber, darunter oder
                            dazwischen. Stimmt es, bleibt ihr heil. Liegt ihr falsch, kostet es ein Leben.
                        </p>
                        <p>Der Host sucht eine Liste aus.</p>
                    </div>
                ) : (
                    <>
                        <h2 className="rank-title">{round.title}</h2>
                        <div className={`rank-board columns-${columns}`} ref={board}>
                            <Ladder round={round} columns={columns} />
                            <div className="rank-side">
                                <div role="status">
                                    <h3>{headline(round, best)}</h3>
                                </div>
                                {!round.over && (
                                    <>
                                        <ul className="rank-offered" aria-label="Auswahl">
                                            {round.offered.map((entry) => (
                                                <li
                                                    key={entry.id}
                                                    className={entry.id === round.turn.entryId ? "picked" : undefined}
                                                >
                                                    {entry.name}
                                                </li>
                                            ))}
                                        </ul>
                                        <p>
                                            {round.reserve
                                                ? `Noch ${round.reserve} in der Reserve`
                                                : "Die Reserve ist leer"}
                                        </p>
                                    </>
                                )}
                                {round.over && <Confetti />}
                            </div>
                        </div>
                    </>
                )}

                <ul className="rank-seats" aria-label="Spieler">
                    {players.map((player) => (
                        <li
                            key={player.id}
                            className={
                                round && !round.over && player.id === round.turn.playerId
                                    ? "turn"
                                    : round && player.lives === 0
                                      ? "gone"
                                      : undefined
                            }
                        >
                            <strong>{player.name}</strong>
                            <span>{hearts(round ? player.lives : screen.lives)}</span>
                        </li>
                    ))}
                </ul>
                <ScreenControls
                    sound={sound}
                    labels={{ soundOn: "Ton an", soundOff: "Ton aus", fullscreen: "Vollbild" }}
                />
            </div>
        </main>
    );
}
