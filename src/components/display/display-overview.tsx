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
                <Radio size={16} /> Lobby {party.party_code}
            </span>
            <ScreenControls sound={sound} labels={{ soundOn: "Ton an", soundOff: "Ton aus", fullscreen: "Vollbild" }} />
            <span className="display-live-state">{canWriteLobby(connectionState) ? "Live" : "Verbindet"}</span>
        </header>
    );

    // No scores here: points are booked when Voting ends, before the Host has revealed anything.
    if (!activeRound && party.game_session_state === "live") {
        return (
            <main className="display-overview display-lobby-mode">
                {header}
                <section className="display-lobby-hero">
                    <div>
                        <span className="broadcast-kicker">
                            {cancelled ? "Runde ausgefallen" : "Zwischen den Runden"}
                        </span>
                        <h1>{cancelled ? "Niemand hat etwas geschickt." : "Warte auf den Host."}</h1>
                        <p>Gleich geht es weiter.</p>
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
                    <span className="broadcast-kicker">Bilderrunde</span>
                    <h1>
                        {activeRound.phase === "voting"
                            ? activeRound.current_turn_nickname
                                ? `${activeRound.current_turn_nickname} ist dran`
                                : "Abstimmung"
                            : activeRound.phase === "revealing"
                              ? "Aufdecken"
                              : activeRound.phase === "results"
                                ? "Ergebnis"
                                : "Schreibt eine Bildunterschrift."}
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
                        <span>Sekunden</span>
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
