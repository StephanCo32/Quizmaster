import { NextResponse } from "next/server";
import { getDisplayParty, getDisplayPartyCanonicalCode, getDisplayPartyLobby, getDisplayPictureCaptionCandidates, getDisplayPictureCaptionCompletion, getDisplayPictureCaptionResults, getDisplayPictureCaptionRevealCandidates, getDisplayPictureCaptionRound, getDisplaySessionId } from "@/lib/display/sessions";

export async function GET(_request: Request, context: { params: Promise<{ partyCode: string }> }) {
    const displaySessionId = await getDisplaySessionId();
    const { partyCode } = await context.params;
    if (!displaySessionId || !/^[A-Za-z0-9]{6}$/.test(partyCode)) return NextResponse.json({ error: "not_found" }, { status: 404 });
    try {
        const canonicalCode = await getDisplayPartyCanonicalCode(displaySessionId, partyCode);
        if (!canonicalCode) return NextResponse.json({ error: "not_found" }, { status: 404 });
        const party = await getDisplayParty(displaySessionId, canonicalCode);
        if (!party) return NextResponse.json({ error: "not_found" }, { status: 404 });
        const activeRound = await getDisplayPictureCaptionRound(displaySessionId, canonicalCode);
        const [roster, completion, candidates, revealCandidates, results] = await Promise.all([getDisplayPartyLobby(displaySessionId, canonicalCode), getDisplayPictureCaptionCompletion(displaySessionId, canonicalCode), getDisplayPictureCaptionCandidates(displaySessionId, canonicalCode), getDisplayPictureCaptionRevealCandidates(displaySessionId, canonicalCode), getDisplayPictureCaptionResults(displaySessionId, canonicalCode)]);
        return NextResponse.json({ canonicalCode, party, roster, activeRound, completion, candidates, revealCandidates, results });
    } catch {
        return NextResponse.json({ error: "not_found" }, { status: 404 });
    }
}