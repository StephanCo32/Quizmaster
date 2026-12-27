import { NextResponse } from "next/server";
import { z } from "zod";
import { getHost } from "@/lib/host/session";
import { applyHostAction, hostActionSchema, RangeleiRuleError, toHostView } from "@/lib/rangelei/game";
import { changeRankGame, getRankGame, getRankList, markListPlayed } from "@/lib/rangelei/store";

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
    const game = access && (await getRankGame(access.gameId, access.hostId));
    if (!game) return notFound();
    return NextResponse.json(toHostView(game.revision, game.state, Date.now()));
}

export async function POST(request: Request, context: Context) {
    const access = await authorize(context);
    if (!access) return notFound();
    const parsed = hostActionSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "invalid_request" }, { status: 400 });
    const action = parsed.data;
    try {
        const list = action.type === "start" ? await getRankList(access.hostId, action.listId) : null;
        const game = await changeRankGame(
            access.gameId,
            (state) => applyHostAction(state, action, Date.now(), list ?? undefined),
            access.hostId,
        );
        if (!game) return notFound();
        if (action.type === "start" && game.state.round?.list.id === action.listId)
            await markListPlayed(access.hostId, action.listId, new Date().toISOString());
        return NextResponse.json(toHostView(game.revision, game.state, Date.now()));
    } catch (error) {
        if (error instanceof RangeleiRuleError) return NextResponse.json({ error: error.message }, { status: 409 });
        return NextResponse.json({ error: "Speichern fehlgeschlagen." }, { status: 503 });
    }
}
