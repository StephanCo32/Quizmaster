import { NextResponse } from "next/server";
import { z } from "zod";
import {
    adjustPartyScore,
    closeParty,
    createSuccessorGameSession,
    deleteParty,
    finishGameSession,
    getHostParty,
} from "@/lib/host/parties";
import { getHost } from "@/lib/host/session";
import { publishLobbyInvalidation } from "@/lib/realtime/lobby-invalidation";
const base = z.object({ commandId: z.string().uuid(), expectedRevision: z.number().int().nonnegative() });
const schema = z.discriminatedUnion("action", [
    base.extend({ action: z.literal("finish") }).strict(),
    base.extend({ action: z.literal("close") }).strict(),
    base.extend({ action: z.literal("successor") }).strict(),
    base
        .extend({
            action: z.literal("adjust"),
            memberId: z.string().uuid(),
            delta: z
                .number()
                .int()
                .min(-100)
                .max(100)
                .refine((value) => value !== 0),
        })
        .strict(),
    base.extend({ action: z.literal("delete") }).strict(),
]);
export async function POST(request: Request, context: { params: Promise<{ partyId: string }> }) {
    const host = await getHost();
    const parsed = schema.safeParse(await request.json());
    if (!host) return NextResponse.json({ error: "not_found" }, { status: 404 });
    if (!parsed.success) return NextResponse.json({ error: "invalid_request" }, { status: 400 });
    const partyId = (await context.params).partyId;
    const party = await getHostParty(host.id, partyId);
    if (!party) return NextResponse.json({ error: "not_found" }, { status: 404 });
    try {
        if (parsed.data.action === "delete") {
            await deleteParty({ hostId: host.id, partyId, ...parsed.data });
            await publishLobbyInvalidation({ gameSessionId: party.game_session_id, revision: party.revision + 1 });
            return NextResponse.json({ deleted: true });
        }
        const result =
            parsed.data.action === "finish"
                ? await finishGameSession({ hostId: host.id, partyId, ...parsed.data })
                : parsed.data.action === "close"
                  ? await closeParty({
                        hostId: host.id,
                        partyId,
                        commandId: parsed.data.commandId,
                        expectedRevision: party.revision,
                    })
                  : parsed.data.action === "successor"
                    ? await createSuccessorGameSession({ hostId: host.id, partyId, ...parsed.data })
                    : await adjustPartyScore({
                          hostId: host.id,
                          partyId,
                          memberId: parsed.data.memberId,
                          delta: parsed.data.delta,
                          commandId: parsed.data.commandId,
                          expectedRevision: parsed.data.expectedRevision,
                      });
        if (!result) throw new Error("lifecycle_failed");
        if (parsed.data.action === "successor")
            await publishLobbyInvalidation({ gameSessionId: party.game_session_id, revision: party.revision + 1 });
        await publishLobbyInvalidation({ gameSessionId: result.game_session_id, revision: result.session_revision });
        return NextResponse.json({ completed: true, revision: result.session_revision });
    } catch {
        return NextResponse.json({ error: "unavailable" }, { status: 409 });
    }
}
