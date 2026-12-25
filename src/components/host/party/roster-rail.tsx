import { UserRoundPlus, UserRoundX } from "lucide-react";
import type { HostParty } from "./use-host-party";

export function RosterRail({ host }: { host: HostParty }) {
    const { roster, busy, busyMemberId, canWrite, setMemberAccess } = host;

    return (
        <aside className="dashboard-rail">
            <span className="rail-label">Player roster</span>
            <div className="roster-list">
                {roster
                    .filter((member) => member.member_id && member.access_status === "joined")
                    .map((member) => (
                        <div className="roster-row" key={member.member_id}>
                            <span
                                className="roster-color"
                                style={{ backgroundColor: member.color }}
                                aria-hidden="true"
                            />
                            <div>
                                <strong>{member.nickname}</strong>
                                <span>
                                    {member.ready ? "Ready" : "Waiting"} · Score {member.score}
                                </span>
                            </div>
                            <button
                                className="icon-button"
                                type="button"
                                disabled={busy || busyMemberId === member.member_id || !canWrite}
                                onClick={() => void setMemberAccess(member)}
                                title={`Remove ${member.nickname}`}
                                aria-label={`Remove ${member.nickname}`}
                            >
                                <UserRoundX aria-hidden="true" />
                            </button>
                        </div>
                    ))}
            </div>
            {roster.some((member) => member.access_status === "removed") && (
                <>
                    <span className="rail-label">Removed</span>
                    <div className="roster-list">
                        {roster
                            .filter((member) => member.access_status === "removed")
                            .map((member) => (
                                <div className="roster-row roster-row-removed" key={member.member_id}>
                                    <div>
                                        <strong>{member.nickname}</strong>
                                        <span>Score {member.score}</span>
                                    </div>
                                    <button
                                        className="icon-button"
                                        type="button"
                                        disabled={busy || busyMemberId === member.member_id || !canWrite}
                                        onClick={() => void setMemberAccess(member)}
                                        title={`Let ${member.nickname} back in`}
                                        aria-label={`Let ${member.nickname} back in`}
                                    >
                                        <UserRoundPlus aria-hidden="true" />
                                    </button>
                                </div>
                            ))}
                    </div>
                </>
            )}
        </aside>
    );
}
