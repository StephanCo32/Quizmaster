import { NextResponse } from "next/server";
import { getHostPartySnapshot } from "@/lib/host/parties";
import { getHost } from "@/lib/host/session";

export async function GET(_request: Request, context: { params: Promise<{ partyId: string }> }) {
    const host = await getHost();
    if (!host) return NextResponse.json({ error: "not_found" }, { status: 404 });
    try {
        const snapshot = await getHostPartySnapshot(host.id, (await context.params).partyId);
        return snapshot ? NextResponse.json(snapshot) : NextResponse.json({ error: "not_found" }, { status: 404 });
    } catch {
        return NextResponse.json({ error: "unavailable" }, { status: 503 });
    }
}
