import type { HostParty } from "./use-host-party";

export function FinishedStep({ host }: { host: HostParty }) {
    const { roster, busy, canWrite, lifecycleCommand } = host;

    return (
        <>
            <p>Finished. Scores can be corrected before the next Game session.</p>
            <div className="roster-list">
                {roster
                    .filter((member) => member.access_status === "joined")
                    .map((member) => (
                        <div className="roster-row" key={`score-${member.member_id}`}>
                            <strong>{member.nickname}</strong>
                            <span>{member.score} points</span>
                            <button
                                className="icon-button"
                                type="button"
                                title={`Subtract one point from ${member.nickname}`}
                                disabled={busy || !canWrite}
                                onClick={() =>
                                    void lifecycleCommand({
                                        action: "adjust",
                                        memberId: member.member_id,
                                        delta: -1,
                                    })
                                }
                            >
                                -
                            </button>
                            <button
                                className="icon-button"
                                type="button"
                                title={`Add one point to ${member.nickname}`}
                                disabled={busy || !canWrite}
                                onClick={() =>
                                    void lifecycleCommand({
                                        action: "adjust",
                                        memberId: member.member_id,
                                        delta: 1,
                                    })
                                }
                            >
                                +
                            </button>
                        </div>
                    ))}
            </div>
            <button
                className="broadcast-action"
                type="button"
                disabled={busy || !canWrite}
                onClick={() => void lifecycleCommand({ action: "successor" })}
            >
                Start next Game session
            </button>
        </>
    );
}
