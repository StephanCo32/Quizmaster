import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { PartySetup } from "@/components/host/party-setup";
import { getHostPartySnapshot } from "@/lib/host/parties";
import { getHost } from "@/lib/host/session";
import { getPartyGame } from "@/lib/party-game/store";

export const metadata: Metadata = { title: "Party control" };

export default async function HostPartyPage({ params }: { params: Promise<{ partyId: string }> }) {
    const { partyId } = await params;
    const host = await getHost();

    if (!host) {
        redirect(`/host?next=${encodeURIComponent(`/host/parties/${partyId}`)}`);
    }

    const snapshot = await getHostPartySnapshot(host.id, partyId);
    if (!snapshot) {
        notFound();
    }

    const { party, roster, rounds, templates, submissions, completion, ballots, revealCandidates } = snapshot;
    const game = await getPartyGame(partyId);
    return (
        <PartySetup
            game={game}
            party={party}
            roster={roster}
            rounds={rounds}
            templates={templates}
            initialSubmissions={submissions}
            initialCompletion={completion}
            initialBallots={ballots}
            initialRevealCandidates={revealCandidates}
        />
    );
}
