import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { contentSchema, greetingLook, greetingRequestSchema, greetingWords, type Greeting } from "@/lib/wall/greeting";

const none = () => new NextResponse(null, { status: 204 });

// Open to anybody: playing against the computer needs no account. Answers only to a name that has a greeting.
export async function POST(request: Request) {
    const parsed = greetingRequestSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({ error: "invalid_request" }, { status: 400 });
    const { name, shown, day } = parsed.data;
    const database = createSupabaseAdminClient();

    const found = await database
        .from("greetings")
        .select("content, until")
        .eq("name", name.toLowerCase())
        .maybeSingle();
    if (!found.data || (found.data.until && Date.parse(found.data.until) < Date.now())) return none();
    const content = contentSchema.safeParse(found.data.content);
    const ids = await database.from("greeting_photos").select("id").order("id");
    if (!content.success || !ids.data?.length) return none();

    const look = greetingLook(shown, ids.data.length);
    const photo = await database
        .from("greeting_photos")
        .select("data, position, whole")
        .eq("id", ids.data[look.photo]!.id)
        .single();
    if (!photo.data) return none();
    const { data: src, position, whole } = photo.data;
    const greeting: Greeting = {
        ...greetingWords(content.data, day),
        design: look.design,
        photo: { src, position, whole },
    };
    return NextResponse.json(greeting);
}
