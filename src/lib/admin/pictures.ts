import "server-only";
import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { PICTURE_BUCKET, unusedPictures } from "./picture-url";

const MAX_BYTES = 4 * 1024 * 1024;
const TYPES: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
};

export async function receivePicture(request: Request, allowed: boolean) {
    if (!allowed) return NextResponse.json({ error: "not_found" }, { status: 404 });
    const file = (await request.formData().catch(() => null))?.get("file");
    if (!(file instanceof File) || !TYPES[file.type] || file.size === 0 || file.size > MAX_BYTES)
        return NextResponse.json({ error: "invalid_picture" }, { status: 400 });

    const storage = createSupabaseAdminClient().storage;
    const path = `${crypto.randomUUID()}.${TYPES[file.type]}`;
    const upload = () => storage.from(PICTURE_BUCKET).upload(path, file, { contentType: file.type });
    let { error } = await upload();
    if (error) {
        // The bucket is created on first use, so no extra setup step is needed.
        await storage.createBucket(PICTURE_BUCKET, {
            public: true,
            fileSizeLimit: MAX_BYTES,
            allowedMimeTypes: Object.keys(TYPES),
        });
        ({ error } = await upload());
    }
    if (error) return NextResponse.json({ error: "upload_failed" }, { status: 503 });
    // Also clears out earlier uploads that were never saved.
    await removeUnusedPictures();
    return NextResponse.json(
        { pictureUrl: storage.from(PICTURE_BUCKET).getPublicUrl(path).data.publicUrl },
        { status: 201 },
    );
}

// Storage is scarce, so this runs after every change to the library. It never makes that change fail.
export async function removeUnusedPictures(replacedUrl?: string) {
    try {
        const supabase = createSupabaseAdminClient();
        const bucket = supabase.storage.from(PICTURE_BUCKET);
        const files: { name: string; created_at: string | null }[] = [];
        for (let offset = 0; ; offset += 1000) {
            const { data, error } = await bucket.list("", { limit: 1000, offset });
            if (error) throw error;
            files.push(...data);
            if (data.length < 1000) break;
        }
        if (files.length === 0) return;
        // Asked after listing: without a complete answer nothing may be deleted.
        const { data: urls, error } = await supabase.rpc("picture_urls_in_use");
        if (error) throw error;
        const names = unusedPictures(files, urls, replacedUrl, Date.now());
        if (names.length > 0) await bucket.remove(names);
    } catch (error) {
        console.error("picture_cleanup_failed", error);
    }
}
