import { describe, expect, it } from "vitest";
import { reloadsForMissingFile } from "./missing-file";

function memory() {
    const values = new Map<string, string>();
    const storage = {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => void values.set(key, value),
    } as Storage;
    return () => storage;
}
const gone = Object.assign(new Error("Failed to load chunk /_next/static/chunks/a.js"), { name: "ChunkLoadError" });

describe("reloadsForMissingFile", () => {
    it("reloads once, and again only a minute later", () => {
        const storage = memory();
        expect(reloadsForMissingFile(gone, storage, 100_000, true)).toBe(true);
        expect(reloadsForMissingFile(gone, storage, 130_000, true)).toBe(false);
        expect(reloadsForMissingFile(gone, storage, 161_000, true)).toBe(true);
    });

    it("leaves other errors, a lost network and a locked storage alone", () => {
        expect(reloadsForMissingFile(new Error("kaputt"), memory(), 100_000, true)).toBe(false);
        expect(reloadsForMissingFile(gone, memory(), 100_000, false)).toBe(false);
        const locked = () => {
            throw new Error("SecurityError");
        };
        expect(reloadsForMissingFile(gone, locked, 100_000, true)).toBe(false);
    });
});
