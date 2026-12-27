import { NextResponse } from "next/server";
import { z } from "zod";
import { toCallScreen } from "@/lib/leitung/game";
import { getDecidedCallGame } from "@/lib/leitung/store";

// Public on purpose: the unguessable game id is the key, and covered words are never returned.
export async function GET(_request: Request, context: { params: Promise<{ gameId: string }> }) {
    const id = z
        .string()
        .uuid()
        .safeParse((await context.params).gameId);
    const game = id.success ? await getDecidedCallGame(id.data) : null;
    if (!game) return NextResponse.json({ error: "not_found" }, { status: 404 });
    return NextResponse.json(toCallScreen(game.title, game.revision, game.state, Date.now()));
}
