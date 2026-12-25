"use client";

import { Clock3, Radio, UsersRound } from "lucide-react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { JoinQr } from "@/components/ui/join-qr";
import { Confetti } from "@/components/ui/confetti";
import { ScreenControls } from "@/components/ui/screen-controls";
import { useGameSounds } from "@/lib/ui/use-game-sounds";
import { useCountdown } from "@/lib/ui/use-countdown";
import { useCancelledRound } from "@/lib/ui/use-cancelled-round";
import { canWriteLobby } from "@/lib/realtime/lobby-subscription";
import { useLobbySynchronization } from "@/lib/realtime/use-lobby-synchronization";
import type {
    ActivePictureCaptionRound,
    BestCaption,
    DisplayMemberProjection,
    DisplayPartyProjection,
    DisplayPartySnapshot,
    DisplayPictureCaptionCandidate,
    PictureCaptionCompletion,
    PictureCaptionResult,
    PictureCaptionRevealCandidate,
} from "@/lib/supabase/database.types";

const LOBBY_MEMBER_LIMIT = 8;

// A near-square grid keeps every item on one screen instead of relying on width alone to pick a column count.
function candidateGridStyle(itemCount: number) {
    return { gridTemplateColumns: `repeat(${Math.max(1, Math.ceil(Math.sqrt(itemCount)))}, minmax(0, 1fr))` };
}

export function DisplayOverview({
    initialParty,
    initialRoster,
    initialActiveRound,
    initialCompletion,
    initialCandidates,
    initialRevealCandidates,
    initialResults,
    initialBestCaptions,
}: {
    initialBestCaptions?: BestCaption[];
    initialParty: DisplayPartyProjection;
    initialRoster: DisplayMemberProjection[];
    initialActiveRound: ActivePictureCaptionRound | null;
    initialCompletion: PictureCaptionCompletion | null;
    initialCandidates: DisplayPictureCaptionCandidate[];
    initialRevealCandidates: PictureCaptionRevealCandidate[];
    initialResults: PictureCaptionResult[];
}) {
    const router = useRouter();
    const [party, setParty] = useState(initialParty);
    const [roster, setRoster] = useState(initialRoster);
    const [activeRound, setActiveRound] = useState(initialActiveRound);
    const [completion, setCompletion] = useState(initialCompletion);
    const [candidates, setCandidates] = useState(initialCandidates);
    const [revealCandidates, setRevealCandidates] = useState(initialRevealCandidates);
    const [results, setResults] = useState(initialResults);
    const [bestCaptions, setBestCaptions] = useState(initialBestCaptions ?? []);

    async function refresh() {
        const response = await fetch(`/api/display/${party.party_code}`, { cache: "no-store" });
        if (response.status === 404) {
            router.replace("/display");
            throw new Error("display_session_unavailable");
        }
        if (!response.ok) throw new Error("display_projection_unavailable");
        const projection = (await response.json()) as DisplayPartySnapshot;
        if (projection.canonicalCode !== party.party_code) {
            router.replace(`/display/${projection.canonicalCode}`);
            return;
        }
        setParty(projection.party);
        setRoster(projection.roster);
        setActiveRound(projection.activeRound);
        setCompletion(projection.completion);
        setCandidates(projection.candidates);
        setRevealCandidates(projection.revealCandidates);
        setResults(projection.results);
        setBestCaptions(projection.bestCaptions ?? []);
    }

    const connectionState = useLobbySynchronization({
        gameSessionId: party.game_session_id,
        revision: party.session_revision,
        refetch: refresh,
    });
    const deadline = activeRound?.captioning_deadline ?? activeRound?.turn_deadline ?? null;
    const secondsRemaining = useCountdown(
        deadline,
        activeRound?.paused_remaining_seconds ?? activeRound?.turn_paused_remaining_seconds ?? null,
        () => void refresh().catch(() => undefined),
    );
    const sound = useGameSounds(
        deadline ? secondsRemaining : null,
        party.game_session_state === "finished" || activeRound?.phase === "results",
        activeRound?.phase === "revealing"
            ? revealCandidates.filter(
                  (candidate) => candidate.is_official || (candidate.author_nicknames?.length ?? 0) > 0,
              ).length
            : 0,
    );
    const cancelled = useCancelledRound(activeRound, party.game_session_state === "live");
    const readyCount = roster.filter((member) => member.ready).length;
    const visibleRoster = roster.slice(0, LOBBY_MEMBER_LIMIT);
    const hiddenRosterCount = roster.length - visibleRoster.length;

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

    const ranking = [...roster].sort((a, b) => b.score - a.score);
    const topScore = ranking[0]?.score ?? 0;
    const scoreboard = (
        <ol className="display-ranking">
            {ranking.map((member) => (
                <li
                    className={topScore > 0 && member.score === topScore ? "display-ranking-leader" : undefined}
                    key={member.member_id}
                >
                    <span className="roster-color" style={{ backgroundColor: member.color }} aria-hidden="true" />
                    <strong>{member.nickname}</strong>
                    <b>{member.score}</b>
                </li>
            ))}
        </ol>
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
        return (
            <main className="display-overview display-lobby-mode">
                {header}
                <section className="display-lobby-hero">
                    <div>
                        <span className="broadcast-kicker">Lobby open</span>
                        <h1>Join the party</h1>
                        <p>Scan the QR code or enter this code on your phone.</p>
                    </div>
                    <JoinQr partyCode={party.party_code} />
                    <div className="display-party-code" aria-label={`Party code ${party.party_code}`}>
                        {party.party_code}
                    </div>
                </section>
                <section className="display-lobby-roster">
                    <div className="display-lobby-summary">
                        <UsersRound aria-hidden="true" />
                        <div>
                            <span>{roster.length} Players</span>
                            <strong>{readyCount} ready</strong>
                        </div>
                    </div>
                    <div className="display-roster">
                        {visibleRoster.map((member) => (
                            <div className="display-member" key={member.member_id}>
                                <span
                                    className="roster-color"
                                    style={{ backgroundColor: member.color }}
                                    aria-hidden="true"
                                />
                                <strong>{member.nickname}</strong>
                                <span>{member.ready ? "Ready" : "Joining"}</span>
                            </div>
                        ))}
                        {hiddenRosterCount > 0 && (
                            <div className="display-member display-overflow">
                                <strong>+{hiddenRosterCount}</strong>
                                <span>more Players</span>
                            </div>
                        )}
                    </div>
                </section>
            </main>
        );
    }

    if (party.game_session_state === "finished") {
        const winners = ranking
            .filter((member) => member.score === topScore && topScore > 0)
            .map((member) => member.nickname);
        return (
            <main className="display-overview display-lobby-mode display-finished">
                {header}
                {winners.length > 0 && <Confetti />}
                <section className="display-game-heading">
                    <div>
                        <span className="broadcast-kicker">Session complete</span>
                        <h1>{winners.length > 0 ? `${winners.join(" & ")} wins!` : "That is a wrap."}</h1>
                    </div>
                </section>
                {scoreboard}
                {bestCaptions.length > 0 && (
                    <section className="display-best">
                        <h2>Best captions of the night</h2>
                        <ul>
                            {bestCaptions.map((best, index) => (
                                <li key={index}>
                                    <p>{best.caption}</p>
                                    <span>
                                        {best.author_nicknames.join(", ")} · {best.points}{" "}
                                        {best.points === 1 ? "vote" : "votes"}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </section>
                )}
            </main>
        );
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
            {activeRound.phase === "captioning" && (
                <section className="display-caption-stage">
                    <Image
                        className="display-round-image"
                        src={`/api/display/${party.party_code}/rounds/${activeRound.round_id}/picture`}
                        alt="Picture caption round"
                        width={1280}
                        height={720}
                        unoptimized
                    />
                    <div className="display-response-count">
                        <span className="broadcast-kicker">Captions received</span>
                        <strong key={completion?.submission_count ?? 0}>
                            {completion?.submission_count ?? 0}
                            <small> / {completion?.eligible_count ?? 0}</small>
                        </strong>
                    </div>
                </section>
            )}
            {activeRound.phase === "voting" && (
                <section className="display-candidate-stage" style={candidateGridStyle(candidates.length)}>
                    {candidates.map((candidate) => (
                        <article className="display-candidate" key={candidate.candidate_id}>
                            <span>{candidate.letter}</span>
                            <p>{candidate.caption}</p>
                            <div className="display-candidate-votes">
                                {(candidate.voter_colors ?? []).map((color, index) => (
                                    <span
                                        key={index}
                                        className="roster-color"
                                        style={{ backgroundColor: color }}
                                        aria-hidden="true"
                                    />
                                ))}
                            </div>
                        </article>
                    ))}
                </section>
            )}
            {activeRound.phase === "revealing" && (
                <section
                    className="display-candidate-stage reveal-grid"
                    style={{ gridTemplateColumns: revealCandidates.length > 5 ? "repeat(2, minmax(0, 1fr))" : "1fr" }}
                >
                    {revealCandidates.map((candidate) => (
                        <article
                            className="reveal-card"
                            key={candidate.candidate_id}
                            style={
                                candidate.author_colors?.[0] ? { borderColor: candidate.author_colors[0] } : undefined
                            }
                        >
                            <span className="reveal-card-letter">{candidate.letter}</span>
                            <span className="reveal-card-caption">
                                <p>{candidate.caption}</p>
                            </span>
                            {(candidate.voter_nicknames?.length ?? 0) > 0 && (
                                <div className="reveal-card-voters">
                                    {candidate.voter_colors!.map((color, index) => (
                                        <span
                                            key={index}
                                            className="roster-color"
                                            style={{ backgroundColor: color }}
                                            aria-hidden="true"
                                            title={candidate.voter_nicknames?.[index]}
                                        />
                                    ))}
                                </div>
                            )}
                            {(candidate.is_official || (candidate.author_nicknames?.length ?? 0) > 0) && (
                                <strong className="reveal-card-author">
                                    {candidate.is_official
                                        ? (candidate.author_nicknames?.length ?? 0) > 0
                                            ? `Official · ${candidate.author_nicknames!.join(", ")}`
                                            : "Official"
                                        : candidate.author_nicknames?.join(", ")}
                                </strong>
                            )}
                        </article>
                    ))}
                </section>
            )}
            {activeRound.phase === "results" && (
                <section className="display-candidate-stage" style={candidateGridStyle(results.length)}>
                    {results.map((result) => (
                        <article
                            className="display-candidate display-result"
                            key={`${result.caption}-${result.author_nicknames?.join(",") ?? "official"}`}
                        >
                            {(result.author_colors?.length ?? 0) > 0 && (
                                <div className="reveal-card-voters">
                                    {result.author_colors!.map((color, index) => (
                                        <span
                                            key={index}
                                            className="roster-color"
                                            style={{ backgroundColor: color }}
                                            aria-hidden="true"
                                        />
                                    ))}
                                </div>
                            )}
                            <div>
                                <strong>
                                    {result.is_official
                                        ? (result.author_nicknames?.length ?? 0) > 0
                                            ? `Official · ${result.author_nicknames!.join(", ")}`
                                            : "Official"
                                        : result.author_nicknames?.join(", ")}
                                </strong>
                                <p>{result.caption}</p>
                            </div>
                            <b>{result.points}</b>
                        </article>
                    ))}
                </section>
            )}
        </main>
    );
}
