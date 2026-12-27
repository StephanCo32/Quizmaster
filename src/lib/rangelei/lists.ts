// The Host's ranking lists: what one may hold, the CSV format, and a set to start with.
import { z } from "zod";
import { csvRows } from "@/lib/csv";

export const MIN_ENTRIES = 3;
export const MAX_ENTRIES = 200;

export const entrySchema = z.object({ name: z.string().trim().min(1).max(80), value: z.number().finite() });
export const listSchema = z.object({
    title: z.string().trim().min(1).max(120),
    top: z.string().trim().max(30).default("mehr"),
    bottom: z.string().trim().max(30).default("weniger"),
    unit: z.string().trim().max(20).default(""),
    source: z.string().trim().max(500).default(""),
    entries: z.array(entrySchema).min(MIN_ENTRIES).max(MAX_ENTRIES),
});
export type ListInput = z.infer<typeof listSchema>;

// "1.299,5" the German way or a plain "1299.5"; null when it is no number.
export function parseNumber(text: string) {
    let digits = text.trim().replace(/\s/g, "");
    if (digits.includes(",")) digits = digits.replace(/\./g, "").replace(",", ".");
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(digits)) digits = digits.replace(/\./g, "");
    const value = Number(digits);
    return digits && Number.isFinite(value) ? value : null;
}

export const CSV_HEADER = ["Liste", "Eintrag", "Wert", "Einheit", "Oben", "Unten", "Quelle"];

// One row per entry; rows with the same list name belong together. What describes the list is taken
// from its first row.
export function parseListCsv(input: string) {
    const text = input.replace(/^\uFEFF/, "").normalize("NFC");
    const firstLine = text.split("\n", 1)[0];
    const delimiter = [";", "\t", ","].find((candidate) => firstLine.includes(candidate)) ?? ";";
    const [header, ...rows] = csvRows(text, delimiter);
    const names = header?.cells.map((name) => name.toLowerCase()) ?? [];
    const invalidLines: number[] = [];
    const lists: ListInput[] = [];
    const shortLists: string[] = [];
    if (!["liste", "eintrag", "wert"].every((name) => names.includes(name)))
        return { lists, invalidLines, shortLists, missingHeader: true };
    const found = new Map<string, ListInput>();
    for (const { line, cells } of rows) {
        const cell = (name: string) => cells[names.indexOf(name)]?.trim() ?? "";
        const title = cell("liste");
        const entry = entrySchema.safeParse({ name: cell("eintrag"), value: parseNumber(cell("wert")) ?? undefined });
        if (!title || title.length > 120 || !entry.success) {
            invalidLines.push(line);
            continue;
        }
        let list = found.get(title);
        if (!list) {
            list = {
                title,
                top: cell("oben").slice(0, 30) || "mehr",
                bottom: cell("unten").slice(0, 30) || "weniger",
                unit: cell("einheit").slice(0, 20),
                source: cell("quelle").slice(0, 500),
                entries: [],
            };
            found.set(title, list);
        }
        if (list.entries.length < MAX_ENTRIES) list.entries.push(entry.data);
    }
    for (const list of found.values())
        if (list.entries.length < MIN_ENTRIES) shortLists.push(list.title);
        else lists.push(list);
    return { lists, invalidLines, shortLists, missingHeader: false };
}

// Semicolons and a byte order mark, so that Excel opens the file with the right columns and umlauts.
export function toListCsv(lists: ListInput[]) {
    const cell = (value: string) => (/[";\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);
    const rows = lists.flatMap((list) =>
        list.entries.map((entry) => [
            list.title,
            entry.name,
            String(entry.value).replace(".", ","),
            list.unit,
            list.top,
            list.bottom,
            list.source,
        ]),
    );
    return `\uFEFF${[CSV_HEADER, ...rows].map((row) => row.map(cell).join(";")).join("\r\n")}\r\n`;
}
