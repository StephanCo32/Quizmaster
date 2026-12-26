import { NextResponse } from "next/server";
import { z } from "zod";
import { getHost } from "@/lib/host/session";
import { deleteTopic, listTopics, updateTopic } from "@/lib/leitung/store";
import { topicSchema } from "@/lib/leitung/topics";

type Context = { params: Promise<{ topicId: string }> };
const notFound = () => NextResponse.json({ error: "not_found" }, { status: 404 });

async function authorize(context: Context) {
    const host = await getHost();
    const id = z
        .string()
        .uuid()
        .safeParse((await context.params).topicId);
    return host && id.success ? { hostId: host.id, topicId: id.data } : null;
}

export async function PUT(request: Request, context: Context) {
    const access = await authorize(context);
    if (!access) return notFound();
    const parsed = topicSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "invalid_request" }, { status: 400 });
    await updateTopic(access.hostId, access.topicId, parsed.data);
    return NextResponse.json({ topics: await listTopics(access.hostId) });
}

export async function DELETE(_request: Request, context: Context) {
    const access = await authorize(context);
    if (!access) return notFound();
    await deleteTopic(access.hostId, access.topicId);
    return NextResponse.json({ topics: await listTopics(access.hostId) });
}
