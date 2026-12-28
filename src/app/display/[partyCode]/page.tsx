import { notFound, redirect } from "next/navigation";
import { Ceremony } from "@/components/ceremony/ceremony";
import { ceremonyFor } from "@/lib/evening-store";
import { DisplayOverview } from "@/components/display/display-overview";
import { DuelScreenView } from "@/components/duel/duel-screen";
import { HammerScreenView } from "@/components/hammer/screen";
import { CallScreenView } from "@/components/leitung/screen";
import { FollowParty } from "@/components/party-game/follow-party";
import { RangeleiScreenView } from "@/components/rangelei/screen";
import { firstScreen as firstRankScreen, getRankGame } from "@/lib/rangelei/store";
import { WallScreen } from "@/components/wall/screen";
import { ZeitScreen } from "@/components/zeit/screen";
import { firstWallView, getSettledWallGame } from "@/lib/wall/store";
import { getDisplayPartySnapshot, getDisplaySessionId } from "@/lib/display/sessions";
import { toDuelScreen } from "@/lib/duel/game";
import { getGame } from "@/lib/duel/store";
import { firstScreen as firstCallScreen, getCallGame } from "@/lib/leitung/store";
import { firstScreen as firstHammerScreen, getHammerGame } from "@/lib/hammer/store";
import { getPartyByCode, getPartyGame } from "@/lib/party-game/store";
import { screenKey } from "@/lib/party-game/types";
import { firstScreen, getTimeGame } from "@/lib/zeit/store";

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
    const duel = game.kind === "duell" && game.duelGameId ? await getGame(game.duelGameId) : null;
    if (duel)
        return (
            <>
                {follow}
                <DuelScreenView gameId={duel.id} initialScreen={toDuelScreen(duel.title, duel.revision, duel.state)} />
            </>
        );
    const calls = game.kind === "leitung" && game.callGameId ? await getCallGame(game.callGameId) : null;
    if (calls)
        return (
            <>
                {follow}
                <CallScreenView gameId={calls.id} initial={firstCallScreen(calls)} />
            </>
        );
    const block = game.kind === "hammer" && game.hammerGameId ? await getHammerGame(game.hammerGameId) : null;
    if (block)
        return (
            <>
                {follow}
                <HammerScreenView gameId={block.id} initial={firstHammerScreen(block)} />
            </>
        );
    const ranked = game.kind === "rangelei" && game.rankGameId ? await getRankGame(game.rankGameId) : null;
    if (ranked)
        return (
            <>
                {follow}
                <RangeleiScreenView gameId={ranked.id} initial={firstRankScreen(ranked)} />
            </>
        );
    const field = game.kind === "revier" && game.wallGameId ? await getSettledWallGame(game.wallGameId) : null;
    if (field)
        return (
            <>
                {follow}
                <WallScreen gameId={field.id} initial={firstWallView(field)} />
            </>
        );
    const auction = game.kind === "zeit" && game.timeGameId ? await getTimeGame(game.timeGameId) : null;
    if (auction)
        return (
            <>
                {follow}
                <ZeitScreen gameId={auction.id} initial={firstScreen(auction)} joinPath={`/join/${canonicalCode}`} />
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
