import { NextResponse } from "next/server";
import { z } from "zod";
import { getHost } from "@/lib/host/session";
import { applyHostAction, hostActionSchema, settle, TimeRuleError, toHostView } from "@/lib/zeit/game";
import { changeTimeGame, deleteTimeGame, getTimeGame } from "@/lib/zeit/store";

type Context = { params: Promise<{ gameId: string }> };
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
    const game = access && (await getTimeGame(access.gameId, access.hostId));
    if (!game) return notFound();
    const now = Date.now();
    return NextResponse.json(toHostView(game.revision, settle(game.state, now), now));
}

export async function POST(request: Request, context: Context) {
    const access = await authorize(context);
    if (!access) return notFound();
    const parsed = hostActionSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "invalid_request" }, { status: 400 });
    try {
        const game = await changeTimeGame(
            access.gameId,
            (state) => applyHostAction(state, parsed.data, Date.now(), () => crypto.randomUUID()),
            access.hostId,
        );
        return game ? NextResponse.json(toHostView(game.revision, game.state, Date.now())) : notFound();
    } catch (error) {
        if (error instanceof TimeRuleError) return NextResponse.json({ error: error.message }, { status: 409 });
        return NextResponse.json({ error: "Speichern fehlgeschlagen." }, { status: 503 });
    }
}

export async function DELETE(_request: Request, context: Context) {
    const access = await authorize(context);
    if (!access) return notFound();
    await deleteTimeGame(access.hostId, access.gameId);
    return NextResponse.json({ deleted: true });
}
