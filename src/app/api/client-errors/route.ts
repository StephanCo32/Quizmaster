import { NextResponse } from "next/server";
import { z } from "zod";
import { deviceName } from "@/lib/report/device";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const schema = z.object({
    kind: z.enum(["error", "request", "connection"]),
    page: z.string().max(100),
    message: z.string().min(1).max(500),
    // How long it waited for a network.
    secondsAgo: z.number().int().min(0).max(86_400),
});

const PER_HOUR = 300;
const KEEP_DAYS = 30;
const before = (milliseconds: number) => new Date(Date.now() - milliseconds).toISOString();

// Open to anybody, since a page that is failing may not know who it is. Hence the limit.
export async function POST(request: Request) {
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "invalid_request" }, { status: 400 });
    const { secondsAgo, ...entry } = parsed.data;
    const table = () => createSupabaseAdminClient().from("client_errors");

    const recent = await table().select("id", { count: "exact", head: true }).gte("created_at", before(3_600_000));
    if ((recent.count ?? 0) >= PER_HOUR) return new NextResponse(null, { status: 204 });
    await table()
        .delete()
        .lt("created_at", before(KEEP_DAYS * 86_400_000));
    const { error } = await table().insert({
        ...entry,
        device: deviceName(request.headers.get("user-agent") ?? ""),
        created_at: before(secondsAgo * 1000),
    });
    return new NextResponse(null, { status: error ? 503 : 204 });
}
