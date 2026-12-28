import { NextResponse } from "next/server";
import { z } from "zod";
import { breaksSchema, WallRuleError } from "@/lib/wall/game";
import { createOpenWallGame } from "@/lib/wall/store";

const roundSchema = z.object({
    token: z.string().uuid(),
    name: z.string().trim().min(1).max(30),
    breaks: breaksSchema,
});

// Open on purpose: two people can play without anybody signing in.
export async function POST(request: Request) {
    const parsed = roundSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "invalid_request" }, { status: 400 });
    const { token, name, breaks } = parsed.data;
    try {
        return NextResponse.json({ code: await createOpenWallGame({ token, name }, { breaks }) }, { status: 201 });
    } catch (error) {
        if (error instanceof WallRuleError) return NextResponse.json({ error: error.message }, { status: 429 });
        return NextResponse.json({ error: "Speichern fehlgeschlagen." }, { status: 503 });
    }
}
