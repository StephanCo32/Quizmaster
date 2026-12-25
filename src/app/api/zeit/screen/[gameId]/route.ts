import { NextResponse } from "next/server";
import { z } from "zod";
import { settle, toTimeScreen } from "@/lib/zeit/game";
import { getTimeGame } from "@/lib/zeit/store";

// Public on purpose: the unguessable game id is the key, and only the clock and results are returned.
export async function GET(_request: Request, context: { params: Promise<{ gameId: string }> }) {
    const id = z
        .string()
        .uuid()
        .safeParse((await context.params).gameId);
    const game = id.success ? await getTimeGame(id.data) : null;
    if (!game) return NextResponse.json({ error: "not_found" }, { status: 404 });
    const now = Date.now();
    return NextResponse.json(toTimeScreen(game.title, game.revision, settle(game.state, now), now));
}
