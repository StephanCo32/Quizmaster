import { NextResponse } from "next/server";
import { z } from "zod";
import { getHost } from "@/lib/host/session";
import { addTopics, listTopics, markPlayed } from "@/lib/leitung/store";
import { topicSchema } from "@/lib/leitung/topics";

const schema = z.object({ topics: z.array(topicSchema).min(1).max(500) });
const notFound = () => NextResponse.json({ error: "not_found" }, { status: 404 });

export async function GET() {
    const host = await getHost();
    if (!host) return notFound();
    return NextResponse.json({ topics: await listTopics(host.id) });
}

export async function POST(request: Request) {
    const host = await getHost();
    if (!host) return notFound();
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "invalid_request" }, { status: 400 });
    await addTopics(host.id, parsed.data.topics);
    return NextResponse.json({ topics: await listTopics(host.id) });
}

// Every topic counts as not played again.
export async function DELETE() {
    const host = await getHost();
    if (!host) return notFound();
    await markPlayed(host.id, null, null);
    return NextResponse.json({ topics: await listTopics(host.id) });
}
