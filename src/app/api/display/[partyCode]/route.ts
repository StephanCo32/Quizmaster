import { NextResponse } from "next/server";
import { getDisplayPartySnapshot, getDisplaySessionId } from "@/lib/display/sessions";

export async function GET(_request: Request, context: { params: Promise<{ partyCode: string }> }) {
    const displaySessionId = await getDisplaySessionId();
    const { partyCode } = await context.params;
    if (!displaySessionId || !/^[A-Za-z0-9]{6}$/.test(partyCode))
        return NextResponse.json({ error: "not_found" }, { status: 404 });
    try {
        const snapshot = await getDisplayPartySnapshot(displaySessionId, partyCode);
        return snapshot ? NextResponse.json(snapshot) : NextResponse.json({ error: "not_found" }, { status: 404 });
    } catch {
        return NextResponse.json({ error: "not_found" }, { status: 404 });
    }
}
