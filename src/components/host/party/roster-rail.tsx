import { UserRoundPlus, UserRoundX } from "lucide-react";
import type { HostParty } from "./use-host-party";

export function RosterRail({ host }: { host: HostParty }) {
    const { roster, busy, busyMemberId, canWrite, setMemberAccess } = host;

    return (
        <aside className="dashboard-rail">
            <span className="rail-label">Spieler</span>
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
                                    {member.ready ? "Bereit" : "Wartet"} · {member.score}{" "}
                                    {member.score === 1 ? "Punkt" : "Punkte"}
                                </span>
                            </div>
                            <button
                                className="icon-button"
                                type="button"
                                disabled={busy || busyMemberId === member.member_id || !canWrite}
                                onClick={() => void setMemberAccess(member)}
                                title={`${member.nickname} entfernen`}
                                aria-label={`${member.nickname} entfernen`}
                            >
                                <UserRoundX aria-hidden="true" />
                            </button>
                        </div>
                    ))}
            </div>
            {roster.some((member) => member.access_status === "removed") && (
                <>
                    <span className="rail-label">Entfernt</span>
                    <div className="roster-list">
                        {roster
                            .filter((member) => member.access_status === "removed")
                            .map((member) => (
                                <div className="roster-row roster-row-removed" key={member.member_id}>
                                    <div>
                                        <strong>{member.nickname}</strong>
                                        <span>
                                            {member.score} {member.score === 1 ? "Punkt" : "Punkte"}
                                        </span>
                                    </div>
                                    <button
                                        className="icon-button"
                                        type="button"
                                        disabled={busy || busyMemberId === member.member_id || !canWrite}
                                        onClick={() => void setMemberAccess(member)}
                                        title={`${member.nickname} wieder reinlassen`}
                                        aria-label={`${member.nickname} wieder reinlassen`}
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
