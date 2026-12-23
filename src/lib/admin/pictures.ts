import "server-only";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { PICTURE_BUCKET, unusedPictures } from "./picture-url";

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
