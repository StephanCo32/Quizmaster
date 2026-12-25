import { NextResponse } from "next/server";
import { z } from "zod";
import { duelActionSchema, DuelRuleError } from "@/lib/duel/game";
import { deleteGame, getGame, runGameAction } from "@/lib/duel/store";
import { getHost } from "@/lib/host/session";

type Context = { params: Promise<{ gameId: string }> };
const schema = z.object({
    expectedRevision: z.number().int().nonnegative(),
    action: duelActionSchema,
    commandId: z.string().uuid().optional(),
});
const notFound = () => NextResponse.json({ error: "not_found" }, { status: 404 });

async function authorize(context: Context) {
    const host = await getHost();
    const id = z
        .string()
        .uuid()
        .safeParse((await context.params).gameId);
    return host && id.success ? { hostId: host.id, gameId: id.data } : null;
}

export async function GET(_request: Request, context: Context) {
    const access = await authorize(context);
    const game = access && (await getGame(access.gameId, access.hostId));
    return game ? NextResponse.json({ game }) : notFound();
}

export async function POST(request: Request, context: Context) {
    const access = await authorize(context);
    if (!access) return notFound();
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "invalid_request" }, { status: 400 });
    try {
        const game = await runGameAction(
            access.hostId,
            access.gameId,
            parsed.data.expectedRevision,
            parsed.data.action,
            parsed.data.commandId,
        );
        return game ? NextResponse.json({ game }) : notFound();
    } catch (error) {
        if (error instanceof DuelRuleError) return NextResponse.json({ error: error.message }, { status: 409 });
        return NextResponse.json({ error: "Speichern fehlgeschlagen." }, { status: 503 });
    }
}

export async function DELETE(_request: Request, context: Context) {
    const access = await authorize(context);
    if (!access) return notFound();
    await deleteGame(access.hostId, access.gameId);
    return NextResponse.json({ deleted: true });
}
