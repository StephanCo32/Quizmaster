import { z } from "zod";

export const questionSchema = z.object({
    prompt: z.string().trim().min(1).max(500),
    answer: z.string().trim().min(1).max(100),
    unit: z.string().trim().max(40).default(""),
    hints: z.array(z.string().trim().min(1).max(300)).max(6).default([]),
    category: z.string().trim().max(60).default(""),
});

export type QuestionInput = z.infer<typeof questionSchema>;

// One question per line: Frage | Antwort | Einheit | Hinweis 1 | Hinweis 2 ...
export function parseQuestionLines(text: string) {
    const questions: QuestionInput[] = [];
    const invalidLines: number[] = [];
    text.split(/\r?\n/).forEach((line, index) => {
        if (!line.trim()) return;
        const [prompt = "", answer = "", unit = "", ...hints] = line.split("|").map((part) => part.trim());
        const parsed = questionSchema.safeParse({ prompt, answer, unit, hints: hints.filter(Boolean) });
        if (parsed.success) questions.push(parsed.data);
        else invalidLines.push(index + 1);
    });
    return { questions, invalidLines };
}

export const SAMPLE_QUESTIONS: QuestionInput[] = parseQuestionLines(`
Wie viele Knochen hat ein erwachsener Mensch? | 206 | Knochen | Ein Baby hat deutlich mehr, etwa 300. | Allein Hände und Füße haben zusammen über 100.
Wie viele Tasten hat ein normales Konzertklavier? | 88 | Tasten | Es sind mehr weiße als schwarze Tasten. | Davon sind 36 schwarz.
In welchem Jahr erschien das erste iPhone? | 2007 | | Angela Merkel war schon Bundeskanzlerin. | Ein Jahr vorher fand das deutsche Sommermärchen statt.
Wie hoch ist der Mount Everest über dem Meeresspiegel? | 8849 | Meter | Der K2 ist mit 8611 Metern der zweithöchste Berg. | Die letzten beiden Ziffern sind 49.
Wie lang ist ein Marathon? | 42195 | Meter | Er ist länger als 40 Kilometer. | Die Strecke geht auf die Olympischen Spiele 1908 in London zurück.
Wie viele Elemente stehen im Periodensystem? | 118 | Elemente | Uran hat die Ordnungszahl 92. | Das letzte heißt Oganesson.
Wie viele Sekunden braucht das Licht von der Sonne zur Erde? | 499 | Sekunden | Es sind mehr als fünf Minuten. | Die Entfernung beträgt rund 150 Millionen Kilometer.
Wie viele Mitgliedstaaten hat die Europäische Union? | 27 | Staaten | 2013 kam als bisher letztes Land Kroatien dazu. | Seit dem Brexit ist es einer weniger.
`).questions;
