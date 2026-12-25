import { NextResponse } from "next/server";
import { getPartyByCode, getPartyGame } from "@/lib/party-game/store";
import { screenKey } from "@/lib/party-game/types";

// Which page the phones and the TV of a Party belong on.
export async function GET(_request: Request, context: { params: Promise<{ partyCode: string }> }) {
    const partyId = await getPartyByCode((await context.params).partyCode);
    if (!partyId) return NextResponse.json({ error: "not_found" }, { status: 404 });
    const game = await getPartyGame(partyId);
    return NextResponse.json({ key: screenKey(game), revision: game.revision });
}
