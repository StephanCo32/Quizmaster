import type { HostParty } from "./use-host-party";

export function VotingStep({ host }: { host: HostParty }) {
    const { rounds, ballots, busy, canWrite, roundCommand } = host;

    return (
        <>
            <p>
                {rounds.find((round) => round.phase === "voting")?.current_turn_nickname
                    ? `${rounds.find((round) => round.phase === "voting")?.current_turn_nickname} ist dran`
                    : "Abstimmung"}
            </p>
            <div className="roster-list">
                {ballots.map((ballot) => (
                    <div className="roster-row" key={`${ballot.candidate_id}-${ballot.voter_nickname ?? "pending"}`}>
                        <div>
                            <strong>{ballot.caption}</strong>
                            <span>{ballot.voter_nickname ?? "Noch keine Stimme"}</span>
                        </div>
                        <b>{ballot.points}</b>
                    </div>
                ))}
            </div>
            <button
                className="broadcast-action"
                type="button"
                disabled={busy || !canWrite}
                onClick={() => void roundCommand({}, "ballots")}
            >
                Zug überspringen
            </button>
        </>
    );
}
