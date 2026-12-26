import { NextResponse } from "next/server";
import { z } from "zod";
import { toHammerScreen } from "@/lib/hammer/game";
import { getHammerGame } from "@/lib/hammer/store";

// Public on purpose: the unguessable game id is the key, and the worth of an item is never returned early.
export async function GET(_request: Request, context: { params: Promise<{ gameId: string }> }) {
    const id = z
        .string()
        .uuid()
        .safeParse((await context.params).gameId);
    const game = id.success ? await getHammerGame(id.data) : null;
    if (!game) return NextResponse.json({ error: "not_found" }, { status: 404 });
    return NextResponse.json(toHammerScreen(game.title, game.revision, game.state, Date.now()));
}
