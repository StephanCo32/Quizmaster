import { NextResponse } from "next/server";
import { findOpenWallGame } from "@/lib/wall/store";

// Tells the start page that a typed code belongs to a round opened from a phone.
export async function GET(_request: Request, context: { params: Promise<{ code: string }> }) {
    const gameId = await findOpenWallGame((await context.params).code);
    return gameId ? NextResponse.json({ gameId }) : NextResponse.json({ error: "not_found" }, { status: 404 });
}
