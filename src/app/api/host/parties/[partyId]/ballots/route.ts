import { NextResponse } from "next/server";
import { z } from "zod";
import { getHost } from "@/lib/host/session";
import { forceSkipPictureCaptionTurn } from "@/lib/host/rounds";
import { publishLobbyInvalidation } from "@/lib/realtime/lobby-invalidation";
const schema = z.object({ commandId: z.string().uuid(), expectedRevision: z.number().int().nonnegative() }).strict();
export async function POST(request: Request, context: { params: Promise<{ partyId: string }> }) {
    const host = await getHost();
    const parsed = schema.safeParse(await request.json());
    if (!host) return NextResponse.json({ error: "not_found" }, { status: 404 });
    if (!parsed.success) return NextResponse.json({ error: "invalid_request" }, { status: 400 });
    try {
        const result = await forceSkipPictureCaptionTurn({
            hostId: host.id,
            partyId: (await context.params).partyId,
            ...parsed.data,
        });
        await publishLobbyInvalidation({ gameSessionId: result.game_session_id, revision: result.session_revision });
        return NextResponse.json({ skipped: true });
    } catch (error) {
        const message = error instanceof Error ? error.message : "unavailable";
        return NextResponse.json(
            { error: message === "voting_closed" ? message : "unavailable" },
            { status: message === "voting_closed" ? 409 : 503 },
        );
    }
}
