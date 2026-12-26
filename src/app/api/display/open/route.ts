import { NextResponse } from "next/server";
import { z } from "zod";
import { authorizeDisplaySession, displaySessionCookieName } from "@/lib/display/sessions";
import { getHost } from "@/lib/host/session";

// The Host's "Anzeige öffnen". A plain link to here, because popup blockers stop tabs a script
// opens but not links. Unlike pairing a TV, the Host stays signed in.
export async function GET(request: Request) {
    const host = await getHost();
    const partyId = z.string().uuid().safeParse(new URL(request.url).searchParams.get("party"));
    const failed = () =>
        new NextResponse("Der Fernseher-Bildschirm konnte nicht geöffnet werden.", {
            status: 404,
            headers: { "content-type": "text/plain; charset=utf-8" },
        });
    if (!host || !partyId.success) return failed();
    const displaySessionId = crypto.randomUUID();
    try {
        const display = await authorizeDisplaySession({
            hostId: host.id,
            displaySessionId,
            partyId: partyId.data,
            commandId: crypto.randomUUID(),
        });
        // Relative, so that it stays on whatever address the Host is using.
        const response = new NextResponse(null, {
            status: 303,
            headers: { location: `/display/${display.party_code}`, "cache-control": "no-store" },
        });
        response.cookies.set(displaySessionCookieName, displaySessionId, {
            httpOnly: true,
            sameSite: "lax",
            secure: process.env.NODE_ENV === "production",
            path: "/",
        });
        return response;
    } catch {
        return failed();
    }
}
