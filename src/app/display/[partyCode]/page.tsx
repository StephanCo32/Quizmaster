import { notFound, redirect } from "next/navigation";
import { DisplayOverview } from "@/components/display/display-overview";
import { getDisplayPartySnapshot, getDisplaySessionId } from "@/lib/display/sessions";

export default async function DisplayPartyPage({ params }: { params: Promise<{ partyCode: string }> }) {
    const { partyCode } = await params;
    const displaySessionId = await getDisplaySessionId();
    if (!displaySessionId) notFound();
    const snapshot = await getDisplayPartySnapshot(displaySessionId, partyCode);
    if (!snapshot) notFound();
    const {
        canonicalCode,
        party,
        roster,
        activeRound,
        completion,
        candidates,
        revealCandidates,
        results,
        bestCaptions,
    } = snapshot;
    if (canonicalCode !== partyCode.toUpperCase()) redirect(`/display/${canonicalCode}`);
    return (
        <DisplayOverview
            initialParty={party}
            initialRoster={roster}
            initialActiveRound={activeRound}
            initialCompletion={completion}
            initialCandidates={candidates}
            initialRevealCandidates={revealCandidates}
            initialResults={results}
            initialBestCaptions={bestCaptions}
        />
    );
}
