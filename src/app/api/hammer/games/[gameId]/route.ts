import { NextResponse } from "next/server";
import { z } from "zod";
import { getHost } from "@/lib/host/session";
import { applyHostAction, HammerRuleError, hostActionSchema, toHostView, type HammerState } from "@/lib/hammer/game";
import { changeHammerGame, getHammerGame, getItem, markPlayed } from "@/lib/hammer/store";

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
    const game = access && (await getHammerGame(access.gameId, access.hostId));
    if (!game) return notFound();
    return NextResponse.json(toHostView(game.revision, game.state, Date.now()));
}

// The items that are on the block or sold in this state.
const taken = (state: HammerState) =>
    new Set([...state.sold.map((sale) => sale.id), ...(state.lot?.status === "unsold" ? [] : [state.lot?.id])]);

export async function POST(request: Request, context: Context) {
    const access = await authorize(context);
    if (!access) return notFound();
    const parsed = hostActionSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "invalid_request" }, { status: 400 });
    const action = parsed.data;
    try {
        const item = action.type === "call" ? await getItem(access.hostId, action.itemId) : null;
        let before: HammerState | undefined;
        const game = await changeHammerGame(
            access.gameId,
            (state) => {
                before = state;
                return applyHostAction(state, action, Date.now(), item ?? undefined);
            },
            access.hostId,
        );
        if (!game) return notFound();
        // An item that was sold or is being sold counts as played; a lot taken back does not.
        const was = taken(before!);
        const now = taken(game.state);
        for (const id of now) if (id && !was.has(id)) await markPlayed(access.hostId, id, new Date().toISOString());
        for (const id of was) if (id && !now.has(id)) await markPlayed(access.hostId, id, null);
        return NextResponse.json(toHostView(game.revision, game.state, Date.now()));
    } catch (error) {
        if (error instanceof HammerRuleError) return NextResponse.json({ error: error.message }, { status: 409 });
        return NextResponse.json({ error: "Speichern fehlgeschlagen." }, { status: 503 });
    }
}
