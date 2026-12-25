import { UsersRound } from "lucide-react";
import type { ReactNode } from "react";
import { EveningStanding } from "@/components/party-game/evening-standing";
import { JoinQr } from "@/components/ui/join-qr";
import type { DisplayParty } from "./use-display-party";

const LOBBY_MEMBER_LIMIT = 8;

export function LobbyScreen({ display, header }: { display: DisplayParty; header: ReactNode }) {
    const { party, roster } = display;
    const readyCount = roster.filter((member) => member.ready).length;
    const visibleRoster = roster.slice(0, LOBBY_MEMBER_LIMIT);
    const hiddenRosterCount = roster.length - visibleRoster.length;

    return (
        <main className="display-overview display-lobby-mode">
            {header}
            <section className="display-lobby-hero">
                <div>
                    <span className="broadcast-kicker">Lobby offen</span>
                    <h1>Macht mit</h1>
                    <p>Scannt den QR-Code oder gebt den Code am Handy ein.</p>
                </div>
                <JoinQr partyCode={party.party_code} />
                <div className="display-party-code" aria-label={`Lobby-Code ${party.party_code}`}>
                    {party.party_code}
                </div>
            </section>
            <EveningStanding partyCode={party.party_code} />
            <section className="display-lobby-roster">
                <div className="display-lobby-summary">
                    <UsersRound aria-hidden="true" />
                    <div>
                        <span>{roster.length} Spieler</span>
                        <strong>{readyCount} bereit</strong>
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
                            <span>{member.ready ? "Bereit" : "Kommt dazu"}</span>
                        </div>
                    ))}
                    {hiddenRosterCount > 0 && (
                        <div className="display-member display-overflow">
                            <strong>+{hiddenRosterCount}</strong>
                            <span>weitere Spieler</span>
                        </div>
                    )}
                </div>
            </section>
        </main>
    );
}
