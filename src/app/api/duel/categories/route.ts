import { NextResponse } from "next/server";
import { z } from "zod";
import { categoryName } from "@/lib/duel/game";
import { addCategory, listCategories, listQuestions, replaceCategory } from "@/lib/duel/store";
import { getHost } from "@/lib/host/session";

// "from" alone removes a category, "to" alone adds one, both together rename it.
const schema = z
    .object({ from: categoryName.optional(), to: categoryName.optional() })
    .refine((body) => body.from || body.to);

export async function POST(request: Request) {
    const host = await getHost();
    if (!host) return NextResponse.json({ error: "not_found" }, { status: 404 });
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "invalid_request" }, { status: 400 });
    const { from, to } = parsed.data;
    if (from) await replaceCategory(host.id, from, to ?? "");
    else await addCategory(host.id, to as string);
    const [categories, questions] = await Promise.all([listCategories(host.id), listQuestions(host.id)]);
    return NextResponse.json({ categories, questions });
}
