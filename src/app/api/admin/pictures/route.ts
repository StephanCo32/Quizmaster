import { NextResponse } from "next/server";
import { getContentAdmin } from "@/lib/host/session";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const BUCKET = "caption-pictures";
const MAX_BYTES = 4 * 1024 * 1024;
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" };

// Stores a photo from the Host's device and returns the URL a template can point at.
export async function POST(request: Request) {
    if (!(await getContentAdmin())) return NextResponse.json({ error: "not_found" }, { status: 404 });
    const file = (await request.formData().catch(() => null))?.get("file");
    if (!(file instanceof File) || !TYPES[file.type] || file.size === 0 || file.size > MAX_BYTES) return NextResponse.json({ error: "invalid_picture" }, { status: 400 });

    const storage = createSupabaseAdminClient().storage;
    const path = `${crypto.randomUUID()}.${TYPES[file.type]}`;
    const upload = () => storage.from(BUCKET).upload(path, file, { contentType: file.type });
    let { error } = await upload();
    if (error) {
        // The bucket is created on first use, so no extra setup step is needed.
        await storage.createBucket(BUCKET, { public: true, fileSizeLimit: MAX_BYTES, allowedMimeTypes: Object.keys(TYPES) });
        ({ error } = await upload());
    }
    if (error) return NextResponse.json({ error: "upload_failed" }, { status: 503 });
    return NextResponse.json({ pictureUrl: storage.from(BUCKET).getPublicUrl(path).data.publicUrl }, { status: 201 });
}
