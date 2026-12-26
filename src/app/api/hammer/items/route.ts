import { NextResponse } from "next/server";
import { z } from "zod";
import { getHost } from "@/lib/host/session";
import { itemSchema } from "@/lib/hammer/items";
import { addItems, listItems, markPlayed } from "@/lib/hammer/store";

const schema = z.object({ items: z.array(itemSchema).min(1).max(500) });
const notFound = () => NextResponse.json({ error: "not_found" }, { status: 404 });

export async function GET() {
    const host = await getHost();
    if (!host) return notFound();
    return NextResponse.json({ items: await listItems(host.id) });
}

export async function POST(request: Request) {
    const host = await getHost();
    if (!host) return notFound();
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "invalid_request" }, { status: 400 });
    await addItems(host.id, parsed.data.items);
    return NextResponse.json({ items: await listItems(host.id) });
}

// Every item counts as not played again.
export async function DELETE() {
    const host = await getHost();
    if (!host) return notFound();
    await markPlayed(host.id, null, null);
    return NextResponse.json({ items: await listItems(host.id) });
}
