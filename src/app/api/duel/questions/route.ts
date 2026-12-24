import { NextResponse } from "next/server";
import { z } from "zod";
import { questionSchema } from "@/lib/duel/questions";
import { addQuestions, listQuestions } from "@/lib/duel/store";
import { getHost } from "@/lib/host/session";

const schema = z.object({ questions: z.array(questionSchema).min(1).max(1000) });

export async function GET() {
    const host = await getHost();
    if (!host) return NextResponse.json({ error: "not_found" }, { status: 404 });
    return NextResponse.json({ questions: await listQuestions(host.id) });
}

export async function POST(request: Request) {
    const host = await getHost();
    if (!host) return NextResponse.json({ error: "not_found" }, { status: 404 });
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "invalid_request" }, { status: 400 });
    await addQuestions(host.id, parsed.data.questions);
    return NextResponse.json({ questions: await listQuestions(host.id) });
}
