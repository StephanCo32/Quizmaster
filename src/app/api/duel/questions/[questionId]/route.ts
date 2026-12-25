import { NextResponse } from "next/server";
import { z } from "zod";
import { questionSchema } from "@/lib/duel/questions";
import { deleteQuestion, listQuestions, updateQuestion } from "@/lib/duel/store";
import { getHost } from "@/lib/host/session";

type Context = { params: Promise<{ questionId: string }> };

async function authorize(context: Context) {
    const host = await getHost();
    const id = z
        .string()
        .uuid()
        .safeParse((await context.params).questionId);
    return host && id.success ? { hostId: host.id, questionId: id.data } : null;
}

export async function PUT(request: Request, context: Context) {
    const access = await authorize(context);
    if (!access) return NextResponse.json({ error: "not_found" }, { status: 404 });
    const parsed = questionSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "invalid_request" }, { status: 400 });
    await updateQuestion(access.hostId, access.questionId, parsed.data);
    return NextResponse.json({ questions: await listQuestions(access.hostId) });
}

export async function DELETE(_request: Request, context: Context) {
    const access = await authorize(context);
    if (!access) return NextResponse.json({ error: "not_found" }, { status: 404 });
    await deleteQuestion(access.hostId, access.questionId);
    return NextResponse.json({ questions: await listQuestions(access.hostId) });
}
