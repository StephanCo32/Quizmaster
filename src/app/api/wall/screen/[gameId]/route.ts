import { NextResponse } from "next/server";
import { z } from "zod";
import { toWallView } from "@/lib/wall/game";
import { getSettledWallGame } from "@/lib/wall/store";

// Public on purpose: the unguessable game id is the key, and nothing on the board is secret.
export async function GET(_request: Request, context: { params: Promise<{ gameId: string }> }) {
    const id = z
        .string()
        .uuid()
        .safeParse((await context.params).gameId);
    const game = id.success ? await getSettledWallGame(id.data) : null;
    if (!game) return NextResponse.json({ error: "not_found" }, { status: 404 });
    return NextResponse.json(toWallView(game.revision, game.state, Date.now()));
}
