import { NextResponse } from "next/server";
import { z } from "zod";
import { getPlayerId } from "@/lib/player/identity";
import { castPictureCaptionBallot } from "@/lib/player/parties";
import { publishLobbyInvalidation } from "@/lib/realtime/lobby-invalidation";
const schema = z
    .object({
        commandId: z.string().uuid(),
        expectedRevision: z.number().int().nonnegative(),
        candidateId: z.string().uuid(),
    })
    .strict();
export async function POST(request: Request, context: { params: Promise<{ partyCode: string }> }) {
    const playerId = await getPlayerId();
    const parsed = schema.safeParse(await request.json());
    if (!playerId) return NextResponse.json({ error: "not_found" }, { status: 404 });
    if (!parsed.success) return NextResponse.json({ error: "invalid_request" }, { status: 400 });
    const { partyCode } = await context.params;
    try {
        const result = await castPictureCaptionBallot({ playerId, partyCode, ...parsed.data });
        await publishLobbyInvalidation({ gameSessionId: result.game_session_id, revision: result.session_revision });
        return NextResponse.json({ cast: true });
    } catch (error) {
        const message = error instanceof Error ? error.message : "unavailable";
        const knownConflicts = new Set([
            "ballot_already_cast",
            "not_your_turn",
            "turn_expired",
            "stale_revision",
            "voting_paused",
        ]);
        return NextResponse.json(
            { error: knownConflicts.has(message) ? message : "unavailable" },
            { status: knownConflicts.has(message) ? 409 : 503 },
        );
    }
}
