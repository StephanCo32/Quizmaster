import { NextResponse } from "next/server";
import { listQuestions, setPlayed } from "@/lib/duel/store";
import { getHost } from "@/lib/host/session";

// Forgets which questions were played, so that all of them are fresh again.
export async function DELETE() {
    const host = await getHost();
    if (!host) return NextResponse.json({ error: "not_found" }, { status: 404 });
    await setPlayed(host.id, null);
    return NextResponse.json({ questions: await listQuestions(host.id) });
}
