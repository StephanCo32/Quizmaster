import type { PlayerLobbyState } from "./use-player-lobby";

export function VotingPanel({ lobby }: { lobby: PlayerLobbyState }) {
    const { activeRound, candidates, selectedCandidateId, setSelectedCandidateId, busy, canWrite, castBallot } = lobby;
    if (!activeRound) return null;
    const paused = activeRound.paused_remaining_seconds !== null || activeRound.turn_paused_remaining_seconds !== null;
    const hasVoted = candidates[0]?.has_voted ?? false;

    return (
        <section
            className={`broadcast-panel turn-banner${activeRound.is_my_turn && !hasVoted ? " turn-banner-active" : ""}`}
        >
            <div className="vote-grid">
                {candidates.map((candidate) => {
                    return (
                        <button
                            className="roster-row roster-row-selectable vote-letter"
                            type="button"
                            key={candidate.candidate_id}
                            disabled={busy || hasVoted || (activeRound.is_my_turn && (paused || !canWrite))}
                            aria-pressed={selectedCandidateId === candidate.candidate_id}
                            onClick={() => setSelectedCandidateId(candidate.candidate_id)}
                        >
                            <strong>{candidate.letter}</strong>
                            {candidate.is_own && <span style={{ color: candidate.own_color }}>deine</span>}
                        </button>
                    );
                })}
            </div>
            {activeRound.is_my_turn && !hasVoted && (
                <button
                    className="broadcast-action"
                    type="button"
                    disabled={busy || !canWrite || paused || !selectedCandidateId}
                    onClick={() => void castBallot()}
                >
                    {selectedCandidateId
                        ? `Antwort ${candidates.find((candidate) => candidate.candidate_id === selectedCandidateId)?.letter ?? ""} abschicken`
                        : "Erst einen Buchstaben wählen"}
                </button>
            )}
            {!activeRound.is_my_turn && !hasVoted && (
                <p>
                    {selectedCandidateId
                        ? "Gemerkt. Schick ab, wenn du dran bist."
                        : "Du kannst schon einen Buchstaben wählen, während du wartest."}
                </p>
            )}
            {hasVoted && <p>Deine Stimme ist drin. Warte auf das Ergebnis.</p>}
        </section>
    );
}
