import { NextResponse } from "next/server";
import { z } from "zod";
import { getHost } from "@/lib/host/session";
import { applyHostAction, CallRuleError, hostActionSchema, toHostView } from "@/lib/leitung/game";
import { changeCallGame, getCallGame, getDecidedCallGame, markPlayed, pickTopic } from "@/lib/leitung/store";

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
    const game = access && (await getDecidedCallGame(access.gameId, access.hostId));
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
        const before = await getCallGame(access.gameId, access.hostId);
        if (!before) return notFound();
        // Only a start needs a topic, and only one that is still due.
        const topic =
            action.type === "start" && action.round === before.state.roundsPlayed + 1
                ? await pickTopic(access.hostId, before.state.settings.repeat, action.topicId)
                : null;
        const game = await changeCallGame(
            access.gameId,
            (state) => applyHostAction(state, action, Date.now(), topic ?? undefined),
            access.hostId,
        );
        if (!game) return notFound();
        if (topic && game.state.round?.topic === topic.title)
            await markPlayed(access.hostId, topic.id, new Date().toISOString());
        return NextResponse.json(toHostView(game.revision, game.state, Date.now()));
    } catch (error) {
        if (error instanceof CallRuleError) return NextResponse.json({ error: error.message }, { status: 409 });
        return NextResponse.json({ error: "Speichern fehlgeschlagen." }, { status: 503 });
    }
}
