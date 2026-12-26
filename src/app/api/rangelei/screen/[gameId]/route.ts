import { NextResponse } from "next/server";
import { z } from "zod";
import { toRangeleiScreen } from "@/lib/rangelei/game";
import { getRankGame } from "@/lib/rangelei/store";

// Public on purpose: the unguessable game id is the key, and no value is returned before the Host uncovers them.
export async function GET(_request: Request, context: { params: Promise<{ gameId: string }> }) {
    const id = z
        .string()
        .uuid()
        .safeParse((await context.params).gameId);
    const game = id.success ? await getRankGame(id.data) : null;
    if (!game) return NextResponse.json({ error: "not_found" }, { status: 404 });
    return NextResponse.json(toRangeleiScreen(game.title, game.revision, game.state, Date.now()));
}
