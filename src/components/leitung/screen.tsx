"use client";

import { useEffect, useState } from "react";
import { useTicking, useTimeView } from "@/components/zeit/use-time-view";
import { Confetti } from "@/components/ui/confetti";
import { ScreenControls } from "@/components/ui/screen-controls";
import { timeLeft, type CallScreen } from "@/lib/leitung/game";
import { useGameSounds } from "@/lib/ui/use-game-sounds";
import { useStayAwake } from "@/lib/ui/use-stay-awake";
import { useConnect } from "./use-connect";

const NOTES = [5, 10, 20, 50, 100, 200];
// Other values wear the colour of the next note up.
const noteOf = (value: number) => NOTES.find((note) => value <= note) ?? 200;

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

export function CallScreenView({ gameId, initial }: { gameId: string; initial: CallScreen }) {
    useStayAwake(() => undefined);
    const { view, refetch, serverNow } = useTimeView<CallScreen>({
        gameId,
        url: `/api/leitung/screen/${gameId}`,
        initial,
    });
    const screen = view ?? initial;
    const { round, players, finished } = screen;
    useConnect(round?.connectAt ?? null, refetch, serverNow);
    const scale = useStageScale();
    const running = round?.clock.runningSince != null;
    const now = useTicking(running, serverNow);
    const left = round ? timeLeft(round.clock, now || screen.serverNow) : 0;
    const seconds = Math.ceil(left / 1000);
    const opened = round?.terms.filter((term) => term.text !== null).length ?? 0;
    const sound = useGameSounds(running ? seconds : null, finished, (round?.lineNo ?? 0) + opened);

    const title = finished ? "Endstand" : (round?.topic ?? "Gleich geht’s los!");
    const ranking = [...players].sort((a, b) => b.money - a.money);
    const best = ranking[0]?.money ?? 0;
    const champions = ranking.filter((player) => player.money === best).map((player) => player.name);
    const covered = round ? round.terms.length - opened : 0;
    // Six rows are 68 high; more of them share the same room.
    const rowHeight = round ? Math.min(68, Math.floor((447 - (round.terms.length - 1) * 7) / round.terms.length)) : 68;

    return (
        <main className="hl-screen" lang="de">
            <div className="hl-stage" style={{ transform: `translate(-50%, -50%) scale(${scale})` }}>
                <div className="hl-logo" aria-hidden="true">
                    HEISSE
                    <br />
                    LEITUNG!
                </div>
                <div className="hl-live" aria-hidden="true">
                    ● LIVE
                </div>
                {/* A long topic gets smaller letters instead of being cut off. */}
                <h1 className="hl-task" style={{ fontSize: Math.min(34, Math.floor(900 / title.length)) }}>
                    {title}
                </h1>

                {finished ? (
                    <div className="hl-final">
                        <Confetti />
                        <p>{champions.length > 1 ? "Gleichstand" : "Gewonnen hat"}</p>
                        <strong>{champions.join(" & ") || "Niemand"}</strong>
                        <p>{best} €</p>
                    </div>
                ) : (
                    <ol className="hl-board">
                        {round?.terms.map((term, i) => (
                            <li key={`${round.number}:${i}`} style={{ height: rowHeight }}>
                                <span className="hl-number">{i + 1}</span>
                                <span className={`hl-slot${term.text !== null ? " open" : ""}`}>
                                    <span className="hl-word">
                                        <b>{term.text ?? ""}</b>
                                        <small>
                                            {term.winner ? `${term.winner} · ` : ""}
                                            {term.value} €
                                        </small>
                                    </span>
                                    <span className={`hl-note n${noteOf(term.value)}`} aria-hidden="true">
                                        <i>SPIELGELD</i>
                                        <b>{term.value} €</b>
                                        <i>SPIELGELD</i>
                                    </span>
                                </span>
                            </li>
                        ))}
                    </ol>
                )}

                <aside className="hl-side">
                    {round && !finished && (
                        <>
                            <div className={`hl-call${round.line ? " taken" : ""}`} role="status">
                                {round.over ? (
                                    <em>AUFGELÖST!</em>
                                ) : round.line ? (
                                    <>
                                        <span>In der Leitung:</span>
                                        <em>{round.line}</em>
                                    </>
                                ) : round.clock.paused ? (
                                    <em>PAUSE</em>
                                ) : round.connectAt !== null ? (
                                    <em className="hl-ringing">ES KLINGELT …</em>
                                ) : seconds === 0 ? (
                                    <em>ZEIT UM!</em>
                                ) : (
                                    <>
                                        <em>
                                            JETZT
                                            <br />
                                            ANRUFEN!
                                        </em>
                                        <span>Drück auf deinem Handy!</span>
                                    </>
                                )}
                            </div>
                            <p className={`hl-clock${seconds <= 10 ? " low" : ""}`} role="timer">
                                {round.over ? "–" : seconds}
                            </p>
                        </>
                    )}
                    <ul className="hl-ranks">
                        {ranking.map((player) => (
                            <li key={player.id} className={player.money === best && best > 0 ? "lead" : undefined}>
                                <span>{player.name}</span>
                                <span>{player.money} €</span>
                            </li>
                        ))}
                    </ul>
                </aside>

                {!finished && (
                    <>
                        <p className="hl-hotline" aria-hidden="true">
                            RUF AN: <b>0000 – 12 34 56</b>
                        </p>
                        <p className="hl-burst" aria-hidden="true">
                            NUR NOCH
                            <br />1 LEITUNG
                            <br />
                            FREI!
                        </p>
                    </>
                )}
                <div className="hl-ticker" aria-hidden="true">
                    <span>
                        ★ Heiße Leitung ★{" "}
                        {covered > 0 ? `Noch ${covered} ${covered === 1 ? "Begriff" : "Begriffe"} verdeckt` : "Ruf an"}{" "}
                        ★ Wer traut sich? ★ Ruf JETZT an! ★ *Nur Spielgeld. Anrufe kosten nichts. Keine Gewähr. ★
                    </span>
                </div>

                {round?.line && (
                    <div className="hl-flash" key={`line${round.number}:${round.lineNo}`} aria-hidden="true">
                        <p>LEITUNG STEHT!</p>
                        <strong>{round.line}</strong>
                        <p>Deine Antwort?</p>
                    </div>
                )}
                {round && !round.line && round.wrong > 0 && round.wrong === round.lineNo && (
                    <p className="hl-wrong" key={`wrong${round.number}:${round.wrong}`} role="alert">
                        LEIDER FALSCH!
                    </p>
                )}

                <div className="hl-controls">
                    <ScreenControls
                        sound={sound}
                        labels={{ soundOn: "Ton an", soundOff: "Ton aus", fullscreen: "Vollbild" }}
                    />
                </div>
            </div>
        </main>
    );
}
