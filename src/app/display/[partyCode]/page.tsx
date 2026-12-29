import { notFound, redirect } from "next/navigation";
import { Ceremony } from "@/components/ceremony/ceremony";
import { ceremonyFor } from "@/lib/evening-store";
import { DisplayOverview } from "@/components/display/display-overview";
import { FollowParty } from "@/components/party-game/follow-party";
import { SCREENS } from "@/components/party-game/screens";
import { getDisplayPartySnapshot, getDisplaySessionId } from "@/lib/display/sessions";
import { getPartyByCode, getPartyGame } from "@/lib/party-game/store";
import { gameIdOf, screenKey } from "@/lib/party-game/types";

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
                <Ceremony data={await ceremonyFor(partyId)} sound />
            </>
        );
    const kind = game.kind === "quizmaster" ? null : game.kind;
    const gameId = kind && gameIdOf(game, kind);
    const screen = kind && gameId ? await SCREENS[kind](gameId, canonicalCode) : null;
    if (screen)
        return (
            <>
                {follow}
                {screen}
            </>
        );
    return (
        <>
            {follow}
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
        </>
    );
}
