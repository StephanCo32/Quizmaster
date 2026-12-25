import { describe, expect, it } from "vitest";
import { unusedPictures } from "./picture-url";

const url = (name: string) => `https://x.supabase.co/storage/v1/object/public/caption-pictures/${name}`;
const now = Date.parse("2026-12-23T12:00:00Z");
const file = (name: string, hoursAgo: number) => ({
    name,
    created_at: new Date(now - hoursAgo * 3_600_000).toISOString(),
});

describe("unused pictures", () => {
    it("keeps everything that is named and every fresh upload", () => {
        expect(
            unusedPictures(
                [file("used.jpg", 100), file("fresh.jpg", 1)],
                [url("used.jpg"), "https://example.com/a.jpg"],
                undefined,
                now,
            ),
        ).toEqual([]);
    });

    it("drops old orphans and a just replaced picture, unless something still names it", () => {
        const files = [file("orphan.jpg", 30), file("replaced.jpg", 1), file("shared.jpg", 1)];
        expect(unusedPictures(files, [url("shared.jpg")], url("replaced.jpg"), now)).toEqual([
            "orphan.jpg",
            "replaced.jpg",
        ]);
        expect(unusedPictures(files, [url("shared.jpg")], url("shared.jpg"), now)).toEqual(["orphan.jpg"]);
    });
});
