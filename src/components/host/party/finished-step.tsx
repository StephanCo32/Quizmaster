import type { HostParty } from "./use-host-party";

export function FinishedStep({ host }: { host: HostParty }) {
    const { roster, busy, canWrite, lifecycleCommand } = host;

    return (
        <>
            <p>Fertig. Vor dem nächsten Spiel kannst du die Punkte korrigieren.</p>
            <div className="roster-list">
                {roster
                    .filter((member) => member.access_status === "joined")
                    .map((member) => (
                        <div className="roster-row" key={`score-${member.member_id}`}>
                            <strong>{member.nickname}</strong>
                            <span>
                                {member.score} {member.score === 1 ? "Punkt" : "Punkte"}
                            </span>
                            <button
                                className="icon-button"
                                type="button"
                                title={`${member.nickname}: einen Punkt abziehen`}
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
                                title={`${member.nickname}: einen Punkt geben`}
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
                Nächstes Spiel starten
            </button>
        </>
    );
}
