import { NextResponse } from "next/server";
import { z } from "zod";
import { getHost } from "@/lib/host/session";
import { createTimeGame } from "@/lib/zeit/store";

const schema = z.object({
    title: z.string().trim().min(1).max(80),
    rounds: z.number().int().min(1).max(100),
    minutes: z.number().int().min(1).max(120),
});

export async function POST(request: Request) {
    const host = await getHost();
    if (!host) return NextResponse.json({ error: "not_found" }, { status: 404 });
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "invalid_request" }, { status: 400 });
    const { title, rounds, minutes } = parsed.data;
    return NextResponse.json({ gameId: await createTimeGame(host.id, title, rounds, minutes) });
}
