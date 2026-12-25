import { NextResponse } from "next/server";
import { z } from "zod";
import { toDuelScreen } from "@/lib/duel/game";
import { getGame } from "@/lib/duel/store";

// Public on purpose: the unguessable game id is the key, and only revealed content is returned.
export async function GET(_request: Request, context: { params: Promise<{ gameId: string }> }) {
    const id = z
        .string()
        .uuid()
        .safeParse((await context.params).gameId);
    const game = id.success ? await getGame(id.data) : null;
    return game
        ? NextResponse.json(toDuelScreen(game.title, game.revision, game.state))
        : NextResponse.json({ error: "not_found" }, { status: 404 });
}
