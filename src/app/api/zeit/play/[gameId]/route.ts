import { NextResponse } from "next/server";
import { z } from "zod";
import { applyPlayerAction, playerActionSchema, settle, TimeRuleError, toPlayerView } from "@/lib/zeit/game";
import { changeTimeGame, getTimeGame } from "@/lib/zeit/store";

type Context = { params: Promise<{ gameId: string }> };
const notFound = () => NextResponse.json({ error: "not_found" }, { status: 404 });

// The phone's own random key says which seat is asking; no account needed.
async function identify(request: Request, context: Context) {
    const id = z
        .string()
        .uuid()
        .safeParse((await context.params).gameId);
    const token = z.string().uuid().safeParse(request.headers.get("x-zeit-token"));
    return id.success && token.success ? { gameId: id.data, token: token.data } : null;
}

export async function GET(request: Request, context: Context) {
    const access = await identify(request, context);
    const game = access && (await getTimeGame(access.gameId));
    if (!access || !game) return notFound();
    const now = Date.now();
    return NextResponse.json(toPlayerView(game.revision, settle(game.state, now), access.token, now));
}

export async function POST(request: Request, context: Context) {
    const access = await identify(request, context);
    if (!access) return notFound();
    const parsed = playerActionSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "invalid_request" }, { status: 400 });
    try {
        const game = await changeTimeGame(access.gameId, (state) =>
            applyPlayerAction(state, access.token, parsed.data, Date.now(), () => crypto.randomUUID()),
        );
        return game ? NextResponse.json(toPlayerView(game.revision, game.state, access.token, Date.now())) : notFound();
    } catch (error) {
        if (error instanceof TimeRuleError) return NextResponse.json({ error: error.message }, { status: 409 });
        return NextResponse.json({ error: "Speichern fehlgeschlagen." }, { status: 503 });
    }
}
