import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PlayerLobby } from "@/components/player/player-lobby";
import { getPlayerId } from "@/lib/player/identity";
import { getPlayerPartySnapshot } from "@/lib/player/parties";

export const metadata: Metadata = { title: "Player Lobby" };

export default async function PlayerPartyPage({ params }: { params: Promise<{ partyCode: string }> }) {
    const { partyCode } = await params;
    const playerId = await getPlayerId();
    if (!playerId) notFound();
    const snapshot = await getPlayerPartySnapshot(playerId, partyCode);
    if (!snapshot || snapshot.roster.length === 0) notFound();
    const { canonicalCode, roster, activeRound, submission, candidates } = snapshot;
    if (canonicalCode !== partyCode.toUpperCase()) redirect(`/play/${canonicalCode}`);
    return (
        <PlayerLobby
            partyCode={canonicalCode}
            initialRoster={roster}
            initialActiveRound={activeRound}
            initialSubmission={submission}
            initialCandidates={candidates}
        />
    );
}
