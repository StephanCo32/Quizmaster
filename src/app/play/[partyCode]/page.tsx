import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Ceremony } from "@/components/ceremony/ceremony";
import { ceremonyFor } from "@/lib/evening-store";
import { CallPhone } from "@/components/leitung/phone";
import { HammerPhone } from "@/components/hammer/phone";
import { FollowParty } from "@/components/party-game/follow-party";
import { PlayerLobby } from "@/components/player/player-lobby";
import { RangeleiPhone } from "@/components/rangelei/phone";
import { WallPhone } from "@/components/wall/phone";
import { Buzzer } from "@/components/zeit/buzzer";
import { getPartyByCode, getPartyGame, partyPlayer, seatToken } from "@/lib/party-game/store";
import { screenKey } from "@/lib/party-game/types";
import { getPlayerId } from "@/lib/player/identity";
import { getPlayerPartySnapshot } from "@/lib/player/parties";

export const metadata: Metadata = { title: "Lobby" };

export default async function PlayerPartyPage({ params }: { params: Promise<{ partyCode: string }> }) {
    const { partyCode } = await params;
    const playerId = await getPlayerId();
    if (!playerId) notFound();
    const snapshot = await getPlayerPartySnapshot(playerId, partyCode);
    if (!snapshot || snapshot.roster.length === 0) notFound();
    const { canonicalCode, roster, activeRound, submission, candidates } = snapshot;
    if (canonicalCode !== partyCode.toUpperCase()) redirect(`/play/${canonicalCode}`);
    const partyId = await getPartyByCode(canonicalCode);
    if (!partyId) notFound();
    const game = await getPartyGame(partyId);
    const follow = (
        <FollowParty partyId={partyId} partyCode={canonicalCode} shown={screenKey(game)} revision={game.revision} />
    );
    if (game.ceremony)
        return (
            <>
                {follow}
                <Ceremony data={await ceremonyFor(partyId)} />
            </>
        );
    // Somebody the Host removed stays on the Quizmaster page, which says so.
    const elsewhere = game.kind !== null && game.kind !== "quizmaster";
    const player = elsewhere ? await partyPlayer(partyId, playerId) : null;
    if (player && game.kind === "leitung" && game.callGameId)
        return (
            <>
                {follow}
                <CallPhone gameId={game.callGameId} seat={{ token: seatToken(playerId), name: player.name }} />
            </>
        );
    if (player && game.kind === "hammer" && game.hammerGameId)
        return (
            <>
                {follow}
                <HammerPhone gameId={game.hammerGameId} seat={{ token: seatToken(playerId), name: player.name }} />
            </>
        );
    if (player && game.kind === "rangelei" && game.rankGameId)
        return (
            <>
                {follow}
                <RangeleiPhone gameId={game.rankGameId} seat={{ token: seatToken(playerId), name: player.name }} />
            </>
        );
    if (player && game.kind === "revier" && game.wallGameId)
        return (
            <>
                {follow}
                <WallPhone gameId={game.wallGameId} seat={{ token: seatToken(playerId), name: player.name }} />
            </>
        );
    if (player && game.kind === "zeit" && game.timeGameId)
        return (
            <>
                {follow}
                <Buzzer gameId={game.timeGameId} seat={{ token: seatToken(playerId), name: player.name }} />
            </>
        );
    if (player && game.kind === "duell")
        return (
            <main className="zeit-phone" lang="de">
                {follow}
                <header>
                    <strong>{player.name}</strong>
                    <span>{canonicalCode}</span>
                </header>
                <h1>Duell um die Geld</h1>
                <p className="zeit-status">Schau auf den Fernseher. Deine Einsätze sagst du laut an.</p>
            </main>
        );
    return (
        <>
            {follow}
            <PlayerLobby
                partyCode={canonicalCode}
                initialRoster={roster}
                initialActiveRound={activeRound}
                initialSubmission={submission}
                initialCandidates={candidates}
            />
        </>
    );
}
