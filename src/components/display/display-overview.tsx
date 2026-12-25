"use client";

import { Clock3, Radio } from "lucide-react";
import { ScreenControls } from "@/components/ui/screen-controls";
import { canWriteLobby } from "@/lib/realtime/lobby-subscription";
import { CaptioningStage } from "./overview/captioning-stage";
import { FinishedScreen } from "./overview/finished-screen";
import { LobbyScreen } from "./overview/lobby-screen";
import { ResultsStage } from "./overview/results-stage";
import { RevealStage } from "./overview/reveal-stage";
import { useDisplayParty, type DisplayOverviewProps } from "./overview/use-display-party";
import { VotingStage } from "./overview/voting-stage";

export function DisplayOverview(props: DisplayOverviewProps) {
    const display = useDisplayParty(props);
    const { party, activeRound, connectionState, deadline, secondsRemaining, sound, cancelled } = display;

    const header = (
        <header className="display-overview-header">
            <span className="broadcast-brand">
                <span className="broadcast-mark">Q</span>
                <span>Quizmaster</span>
            </span>
            <span className="signal-chip">
                <Radio size={16} /> Party {party.party_code}
            </span>
            <ScreenControls
                sound={sound}
                labels={{ soundOn: "Sound on", soundOff: "Sound off", fullscreen: "Full screen" }}
            />
            <span className="display-live-state">{canWriteLobby(connectionState) ? "Live" : "Reconnecting"}</span>
        </header>
    );

    // No scores here: points are booked when Voting ends, before the Host has revealed anything.
    if (!activeRound && party.game_session_state === "live") {
        return (
            <main className="display-overview display-lobby-mode">
                {header}
                <section className="display-lobby-hero">
                    <div>
                        <span className="broadcast-kicker">{cancelled ? "Round cancelled" : "Between rounds"}</span>
                        <h1>{cancelled ? "Nobody sent a caption." : "Waiting for the Host."}</h1>
                        <p>The next step is coming up shortly.</p>
                    </div>
                </section>
            </main>
        );
    }

    if (!activeRound && party.game_session_state !== "finished") {
        return <LobbyScreen display={display} header={header} />;
    }

    if (party.game_session_state === "finished") {
        return <FinishedScreen display={display} header={header} />;
    }

    if (!activeRound) return null;

    return (
        <main className="display-overview display-game-mode">
            {header}
            <section className="display-game-heading">
                <div>
                    <span className="broadcast-kicker">Picture-caption round</span>
                    <h1>
                        {activeRound.phase === "voting"
                            ? activeRound.current_turn_nickname
                                ? `${activeRound.current_turn_nickname}'s turn`
                                : "Voting"
                            : activeRound.phase === "revealing"
                              ? "Reveal"
                              : activeRound.phase === "results"
                                ? "Results"
                                : "Write a caption."}
                    </h1>
                </div>
                {secondsRemaining !== null && (
                    <div className="display-timer">
                        <Clock3 aria-hidden="true" />
                        <strong
                            key={secondsRemaining <= 5 && deadline ? secondsRemaining : "calm"}
                            className={secondsRemaining <= 5 && deadline ? "display-timer-low" : undefined}
                        >
                            {secondsRemaining}
                        </strong>
                        <span>seconds</span>
                    </div>
                )}
            </section>
            {activeRound.phase === "captioning" && <CaptioningStage display={display} round={activeRound} />}
            {activeRound.phase === "voting" && <VotingStage display={display} />}
            {activeRound.phase === "revealing" && <RevealStage display={display} />}
            {activeRound.phase === "results" && <ResultsStage display={display} />}
        </main>
    );
}
