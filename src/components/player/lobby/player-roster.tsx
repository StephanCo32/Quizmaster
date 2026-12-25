import type { PartyMemberProjection } from "@/lib/supabase/database.types";

export function PlayerRoster({
    roster,
    inLobby,
    secret,
}: {
    roster: PartyMemberProjection[];
    inLobby: boolean;
    // Points stay hidden until the Host has revealed everything.
    secret: boolean;
}) {
    const ranking = inLobby || secret ? roster : [...roster].sort((a, b) => b.score - a.score);

    return (
        <aside className="dashboard-rail">
            <span className="rail-label">{inLobby ? "Spieler" : "Punktestand"}</span>
            <div className="roster-list">
                {ranking.map((item) => (
                    <div className="roster-row" key={item.member_id}>
                        <span className="roster-color" style={{ backgroundColor: item.color }} aria-hidden="true" />
                        <div>
                            <strong>{item.nickname}</strong>
                            <span key={`${item.score}:${item.ready}`} className="player-score">
                                {inLobby
                                    ? item.ready
                                        ? "Bereit"
                                        : "Wartet"
                                    : secret
                                      ? "…"
                                      : `${item.score} ${item.score === 1 ? "Punkt" : "Punkte"}`}
                            </span>
                        </div>
                    </div>
                ))}
            </div>
        </aside>
    );
}
