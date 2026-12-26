import { NextResponse } from "next/server";
import { z } from "zod";
import { removeUnusedPictures } from "@/lib/admin/pictures";
import { getHost } from "@/lib/host/session";
import { itemSchema } from "@/lib/hammer/items";
import { deleteItem, listItems, updateItem } from "@/lib/hammer/store";

type Context = { params: Promise<{ itemId: string }> };
const notFound = () => NextResponse.json({ error: "not_found" }, { status: 404 });

async function authorize(context: Context) {
    const host = await getHost();
    const id = z
        .string()
        .uuid()
        .safeParse((await context.params).itemId);
    return host && id.success ? { hostId: host.id, itemId: id.data } : null;
}

export async function PUT(request: Request, context: Context) {
    const access = await authorize(context);
    if (!access) return notFound();
    const parsed = itemSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "invalid_request" }, { status: 400 });
    const before = await updateItem(access.hostId, access.itemId, parsed.data);
    await removeUnusedPictures(before === parsed.data.picture ? undefined : before);
    return NextResponse.json({ items: await listItems(access.hostId) });
}

export async function DELETE(_request: Request, context: Context) {
    const access = await authorize(context);
    if (!access) return notFound();
    const before = await deleteItem(access.hostId, access.itemId);
    await removeUnusedPictures(before);
    return NextResponse.json({ items: await listItems(access.hostId) });
}
