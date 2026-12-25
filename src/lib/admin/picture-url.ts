import { z } from "zod";

// HTTPS anywhere; plain HTTP only for the storage of a local Supabase.
export const pictureUrlSchema = z
    .string()
    .url()
    .refine((value) => value.startsWith("https://") || /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(value));

export const PICTURE_BUCKET = "caption-pictures";
// An upload is only saved as a template when the form is sent, so fresh files are left alone.
const UNSAVED_GRACE_MS = 24 * 60 * 60 * 1000;

const storedName = (url: string) => url.split(`/object/public/${PICTURE_BUCKET}/`)[1];

// Which stored files can go: nothing names them, and they were just replaced or have waited long enough.
export function unusedPictures(
    files: { name: string; created_at: string | null }[],
    urlsInUse: string[],
    replacedUrl: string | undefined,
    now: number,
) {
    const used = new Set(urlsInUse.map(storedName));
    const replaced = replacedUrl && storedName(replacedUrl);
    return files
        .filter(
            (file) =>
                !used.has(file.name) &&
                (file.name === replaced || now - Date.parse(file.created_at ?? "") > UNSAVED_GRACE_MS),
        )
        .map((file) => file.name);
}
