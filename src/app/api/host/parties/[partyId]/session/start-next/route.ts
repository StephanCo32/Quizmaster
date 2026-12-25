import { NextResponse } from "next/server";
import { z } from "zod";
import { startNextPictureCaptionRound } from "@/lib/host/rounds";
import { getHost } from "@/lib/host/session";
import { publishLobbyInvalidation } from "@/lib/realtime/lobby-invalidation";
const schema = z.object({ commandId: z.string().uuid(), expectedRevision: z.number().int().nonnegative() }).strict();
export async function POST(request: Request, context: { params: Promise<{ partyId: string }> }) {
    const host = await getHost();
    const parsed = schema.safeParse(await request.json());
    if (!host) return NextResponse.json({ error: "not_found" }, { status: 404 });
    if (!parsed.success) return NextResponse.json({ error: "invalid_request" }, { status: 400 });
    const { partyId } = await context.params;
    try {
        const result = await startNextPictureCaptionRound({ hostId: host.id, partyId, ...parsed.data });
        await publishLobbyInvalidation({ gameSessionId: result.game_session_id, revision: result.session_revision });
        return NextResponse.json({ started: true });
    } catch (error) {
        const message = error instanceof Error ? error.message : "unavailable";
        const known = [
            "stale_revision",
            "round_in_progress",
            "no_joined_players",
            "no_pending_round",
            "official_caption_required",
        ];
        return NextResponse.json(
            { error: known.includes(message) ? message : "unavailable" },
            { status: known.includes(message) ? 409 : 503 },
        );
    }
}
