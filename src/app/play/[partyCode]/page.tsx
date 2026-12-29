import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Ceremony } from "@/components/ceremony/ceremony";
import { ceremonyFor } from "@/lib/evening-store";
import { FollowParty } from "@/components/party-game/follow-party";
import { PHONES } from "@/components/party-game/phones";
import { PlayerLobby } from "@/components/player/player-lobby";
import { getPartyByCode, getPartyGame, partyPlayer, seatToken } from "@/lib/party-game/store";
import { GAMES } from "@/lib/party-game/games";
import { gameIdOf, screenKey } from "@/lib/party-game/types";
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
    const kind = game.kind === "quizmaster" ? null : game.kind;
    const player = kind ? await partyPlayer(partyId, playerId) : null;
    if (kind && player) {
        const Phone = PHONES[kind];
        const gameId = gameIdOf(game, kind);
        if (Phone && gameId)
            return (
                <>
                    {follow}
                    <Phone gameId={gameId} seat={{ token: seatToken(playerId), name: player.name }} />
                </>
            );
        if (!Phone)
            return (
                <main className="zeit-phone" lang="de">
                    {follow}
                    <header>
                        <strong>{player.name}</strong>
                        <span>{canonicalCode}</span>
                    </header>
                    <h1>{GAMES[kind].name}</h1>
                    <p className="zeit-status">Schau auf den Fernseher. Deine Einsätze sagst du laut an.</p>
                </main>
            );
    }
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
