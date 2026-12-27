import { NextResponse } from "next/server";
import { z } from "zod";
import { getHost } from "@/lib/host/session";
import { listSchema } from "@/lib/rangelei/lists";
import { addRankLists, listRankLists, markListPlayed } from "@/lib/rangelei/store";

const schema = z.object({ lists: z.array(listSchema).min(1).max(50) });
const notFound = () => NextResponse.json({ error: "not_found" }, { status: 404 });

export async function GET() {
    const host = await getHost();
    if (!host) return notFound();
    return NextResponse.json({ lists: await listRankLists(host.id) });
}

export async function POST(request: Request) {
    const host = await getHost();
    if (!host) return notFound();
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "invalid_request" }, { status: 400 });
    await addRankLists(host.id, parsed.data.lists);
    return NextResponse.json({ lists: await listRankLists(host.id) });
}

// Every list counts as not played again.
export async function DELETE() {
    const host = await getHost();
    if (!host) return notFound();
    await markListPlayed(host.id, null, null);
    return NextResponse.json({ lists: await listRankLists(host.id) });
}
