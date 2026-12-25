import { NextResponse } from "next/server";
import { z } from "zod";
import { categorySelection, chipValues, repeatedName } from "@/lib/duel/game";
import { createGame } from "@/lib/duel/store";
import { getHost } from "@/lib/host/session";

const schema = z.object({
    title: z.string().trim().min(1).max(80),
    names: z
        .array(z.string().trim().min(1).max(30))
        .min(2)
        .max(8)
        .refine((names) => repeatedName(names) === undefined),
    startMoney: z.number().int().min(1).max(1_000_000),
    categories: categorySelection.optional(),
    chips: chipValues.optional(),
    repeat: z.boolean().optional(),
});

export async function POST(request: Request) {
    const host = await getHost();
    if (!host) return NextResponse.json({ error: "not_found" }, { status: 404 });
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "invalid_request" }, { status: 400 });
    const { title, names, startMoney, categories, chips, repeat } = parsed.data;
    return NextResponse.json({
        gameId: await createGame(host.id, title, names, startMoney, { categories, chips, repeat }),
    });
}
