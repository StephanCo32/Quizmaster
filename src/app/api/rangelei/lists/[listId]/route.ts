import { NextResponse } from "next/server";
import { z } from "zod";
import { getHost } from "@/lib/host/session";
import { listSchema } from "@/lib/rangelei/lists";
import { deleteRankList, listRankLists, updateRankList } from "@/lib/rangelei/store";

type Context = { params: Promise<{ listId: string }> };
const notFound = () => NextResponse.json({ error: "not_found" }, { status: 404 });

async function authorize(context: Context) {
    const host = await getHost();
    const id = z
        .string()
        .uuid()
        .safeParse((await context.params).listId);
    return host && id.success ? { hostId: host.id, listId: id.data } : null;
}

export async function PUT(request: Request, context: Context) {
    const access = await authorize(context);
    if (!access) return notFound();
    const parsed = listSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "invalid_request" }, { status: 400 });
    await updateRankList(access.hostId, access.listId, parsed.data);
    return NextResponse.json({ lists: await listRankLists(access.hostId) });
}

export async function DELETE(_request: Request, context: Context) {
    const access = await authorize(context);
    if (!access) return notFound();
    await deleteRankList(access.hostId, access.listId);
    return NextResponse.json({ lists: await listRankLists(access.hostId) });
}
