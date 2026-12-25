import { NextResponse } from "next/server";
import { eveningRanking } from "@/lib/evening";
import { tonightsGames } from "@/lib/evening-store";
import { getPartyByCode, partyHost } from "@/lib/party-game/store";

// Who leads tonight, for the Lobby screens. Public like the Lobby code itself: names and points only.
export async function GET(_request: Request, context: { params: Promise<{ partyCode: string }> }) {
    const partyId = await getPartyByCode((await context.params).partyCode);
    const hostId = partyId && (await partyHost(partyId));
    if (!hostId) return NextResponse.json({ error: "not_found" }, { status: 404 });
    // A round winner the Host keeps hidden must not show through the standings.
    const games = await tonightsGames(hostId, { publicOnly: true });
    return NextResponse.json({ rows: eveningRanking(games).map(({ name, beaten }) => ({ name, beaten })) });
}
