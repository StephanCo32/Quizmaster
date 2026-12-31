// The greeting after a game against the computer. Who gets one, and what it says, is in the database.
import { z } from "zod";

export const greetingRequestSchema = z.object({
    name: z.string().trim().min(1).max(30),
    // How many greetings this device has closed: picks the look and the photograph.
    shown: z.number().int().min(0).max(1_000_000),
    // The date on the phone, for the day with its own words.
    day: z.iso.date(),
});

const wordsSchema = z.object({ title: z.string(), line: z.string().optional(), kicker: z.string() });
export const contentSchema = wordsSchema.extend({
    special: wordsSchema.extend({ day: z.iso.date() }).optional(),
});

export type Greeting = z.infer<typeof wordsSchema> & {
    special: boolean;
    design: "card" | "full";
    photo: { src: string; position: string; whole: boolean };
};

// The two looks take turns, and every photograph comes in both of them.
export function greetingLook(shown: number, photos: number) {
    return {
        design: (shown + Math.floor(shown / photos)) % 2 === 0 ? ("card" as const) : ("full" as const),
        photo: shown % photos,
    };
}

export function greetingWords(content: z.infer<typeof contentSchema>, day: string) {
    const { special, ...usual } = content;
    if (special?.day !== day) return { ...usual, special: false };
    return { title: special.title, line: special.line, kicker: special.kicker, special: true };
}
