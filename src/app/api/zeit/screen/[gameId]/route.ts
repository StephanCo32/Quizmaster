import { NextResponse } from "next/server";
import { z } from "zod";
import { toTimeScreen } from "@/lib/zeit/game";
import { getSettledTimeGame } from "@/lib/zeit/store";

// Public on purpose: the unguessable game id is the key, and only the clock and results are returned.
export async function GET(_request: Request, context: { params: Promise<{ gameId: string }> }) {
    const id = z
        .string()
        .uuid()
        .safeParse((await context.params).gameId);
    const game = id.success ? await getSettledTimeGame(id.data) : null;
    if (!game) return NextResponse.json({ error: "not_found" }, { status: 404 });
    return NextResponse.json(toTimeScreen(game.title, game.revision, game.state, Date.now()));
}
