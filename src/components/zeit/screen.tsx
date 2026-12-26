"use client";

import { Confetti } from "@/components/ui/confetti";
import { QrCode } from "@/components/ui/join-qr";
import { ScreenControls } from "@/components/ui/screen-controls";
import { useGameSounds } from "@/lib/ui/use-game-sounds";
import { formatTime, type TimeScreen } from "@/lib/zeit/game";
import { Clock } from "./clock";
import { useTicking, useTimeView } from "@/lib/realtime/use-time-view";
import { useStayAwake } from "@/lib/ui/use-stay-awake";

export function ZeitScreen(props: { gameId: string; initial: TimeScreen; joinPath?: string }) {
    useStayAwake(() => undefined);
    const { gameId, initial, joinPath = `/zeit/${gameId}` } = props;
    const { view, serverNow } = useTimeView<TimeScreen>({ gameId, url: `/api/zeit/screen/${gameId}`, initial });
    const screen = view ?? initial;
    const now = useTicking(screen.startsAt !== null, serverNow);
    const sound = useGameSounds(null, screen.finished);
    const lobby = !screen.startsAt && !screen.result && !screen.finished && !screen.voided;

    return (
        <main className="zeit-screen" lang="de">
            <header>
                <strong>{screen.title}</strong>
                {screen.round > 0 && (
                    <span>
                        Runde {screen.round} von {screen.rounds}
                    </span>
                )}
                <ScreenControls
                    sound={sound}
                    labels={{ soundOn: "Ton an", soundOff: "Ton aus", fullscreen: "Vollbild" }}
                />
            </header>
            <div className="zeit-stage">
                {screen.finished ? (
                    <>
                        <Confetti />
                        <h1>{screen.champions.length > 1 ? "Gleichstand" : "Gewonnen hat"}</h1>
                        <p className="zeit-winner">{screen.champions.join(" & ") || "Niemand"}</p>
                    </>
                ) : screen.startsAt !== null ? (
                    <Clock startsAt={screen.startsAt} now={now} className="zeit-clock" />
                ) : lobby ? (
                    <>
                        <QrCode path={joinPath} label="QR-Code zum Mitspielen" caption="Scannen und mitspielen" />
                        <ul className="zeit-names">
                            {screen.names.map((name) => (
                                <li key={name}>{name}</li>
                            ))}
                        </ul>
                    </>
                ) : screen.voided ? (
                    <p className="zeit-winner">Niemand hat gedrückt</p>
                ) : (
                    screen.result && (
                        <>
                            <p className="zeit-clock">{formatTime(screen.result.ms)}</p>
                            {screen.result.winner && <p className="zeit-winner">{screen.result.winner}</p>}
                        </>
                    )
                )}
            </div>
        </main>
    );
}
