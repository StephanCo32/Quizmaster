import { NextResponse } from "next/server";
import { z } from "zod";
import { applyPlayerAction, HammerRuleError, playerActionSchema, toPlayerView } from "@/lib/hammer/game";
import { changeHammerGame, getHammerGame } from "@/lib/hammer/store";

type Context = { params: Promise<{ gameId: string }> };
const notFound = () => NextResponse.json({ error: "not_found" }, { status: 404 });

// The phone's seat key says who is asking.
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
    const game = access && (await getHammerGame(access.gameId));
    if (!access || !game) return notFound();
    return NextResponse.json(toPlayerView(game.revision, game.state, access.token, Date.now()));
}

export async function POST(request: Request, context: Context) {
    const access = await identify(request, context);
    if (!access) return notFound();
    const parsed = playerActionSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "invalid_request" }, { status: 400 });
    // A bid counts from when it arrived, however often it has to be applied again.
    const arrived = Date.now();
    try {
        const game = await changeHammerGame(access.gameId, (state) =>
            applyPlayerAction(state, access.token, parsed.data, arrived, () => crypto.randomUUID()),
        );
        return game ? NextResponse.json(toPlayerView(game.revision, game.state, access.token, Date.now())) : notFound();
    } catch (error) {
        if (error instanceof HammerRuleError) return NextResponse.json({ error: error.message }, { status: 409 });
        return NextResponse.json({ error: "Speichern fehlgeschlagen." }, { status: 503 });
    }
}
