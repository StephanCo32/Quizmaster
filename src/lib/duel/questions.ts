import { z } from "zod";

export const questionSchema = z.object({
    prompt: z.string().trim().min(1).max(500),
    answer: z.string().trim().min(1).max(100),
    unit: z.string().trim().max(40).default(""),
    hints: z.array(z.string().trim().min(1).max(300)).max(6).default([]),
    category: z.string().trim().max(60).default(""),
    // For the Host only: what to tell the Players after the answer, and where it comes from.
    explanation: z.string().trim().max(1000).default(""),
    source: z.string().trim().max(500).default(""),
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
Wie hoch ist der Eiffelturm samt Antenne? | 330 | Meter | Beim Bau 1889 war er rund 312 Meter hoch. | 2022 wuchs er durch eine neue Antenne um 6 Meter.
Wie hoch ist der Kölner Dom? | 157 | Meter | Er ist höher als 140 Meter. | Das Ulmer Münster ist mit gut 161 Metern etwas höher.
Wie viele Tage stand die Berliner Mauer? | 10315 | Tage | Sie wurde im August 1961 gebaut. | Sie fiel im November 1989.
Welchen Durchmesser hat der Mond? | 3474 | Kilometer | Die Erde ist fast viermal so breit. | Er ist kleiner als die Strecke von Berlin nach New York.
Wie viele Länder in Afrika sind Mitglied der Vereinten Nationen? | 54 | Länder | Es sind mehr als in Europa. | Das jüngste ist der Südsudan.
Wie hoch ist die Zugspitze? | 2962 | Meter | Sie ist niedriger als 3000 Meter. | Der Mont Blanc ist über 1800 Meter höher.
Wie viele Jahre dauerte der Hundertjährige Krieg? | 116 | Jahre | Länger, als der Name sagt. | Er begann 1337.
In welchem Jahr fand das erste Oktoberfest statt? | 1810 | | Anlass war eine königliche Hochzeit in Bayern. | Napoleon war damals noch Kaiser.
Wie viele Monate ist eine Elefantenkuh trächtig? | 22 | Monate | Länger als ein Jahr. | Knapp zwei Jahre.
Wie viele verschiedene Quadrate stecken in einem Schachbrett? | 204 | Quadrate | Es zählen auch 2×2, 3×3 und so weiter. | Allein die kleinsten sind schon 64.
Wie schnell ist der Schall in Luft bei 20 Grad? | 343 | Meter pro Sekunde | Ein Kilometer dauert etwa drei Sekunden. | Umgerechnet sind das gut 1200 km/h.
In welchem Jahr sank die Titanic? | 1912 | | Der Erste Weltkrieg hatte noch nicht begonnen. | Es war eine Nacht im April.
Wie viele Steine hat ein Domino-Spiel bis zur Doppel-Sechs? | 28 | Steine | Jede Kombination gibt es genau einmal. | Sieben davon sind Doppelsteine.
`).questions;

export const CSV_HEADER = [
    "Frage",
    "Antwort",
    "Einheit",
    "Kategorie",
    "Hinweis 1",
    "Hinweis 2",
    "Hinweis 3",
    "Hinweis 4",
    "Hinweis 5",
    "Hinweis 6",
    "Erklärung",
    "Quelle",
];

// Excel writes semicolons on a German computer and commas elsewhere; quoted cells may span lines.
export function csvRows(text: string, delimiter: string) {
    const rows: { line: number; cells: string[] }[] = [];
    let cells: string[] = [];
    let cell = "";
    let quoted = false;
    let line = 1;
    let start = 1;
    const endRow = () => {
        cells.push(cell);
        if (cells.some((value) => value.trim())) rows.push({ line: start, cells: cells.map((value) => value.trim()) });
        cells = [];
        cell = "";
    };
    for (let i = 0; i < text.length; i++) {
        const char = text[i];
        if (char === "\n") line++;
        if (quoted) {
            if (char !== '"') cell += char;
            else if (text[i + 1] === '"') cell += text[++i];
            else quoted = false;
        } else if (char === '"' && !cell) quoted = true;
        else if (char === delimiter) {
            cells.push(cell);
            cell = "";
        } else if (char === "\n") {
            endRow();
            start = line;
        } else if (char !== "\r") cell += char;
    }
    endRow();
    return rows;
}

// Columns are found by their names, so their order does not matter and extra ones are ignored.
export function parseQuestionCsv(input: string) {
    // Macs may store an umlaut as two characters; the column names are compared as one.
    const text = input.replace(/^\uFEFF/, "").normalize("NFC");
    const firstLine = text.split("\n", 1)[0];
    const delimiter = [";", "\t", ","].find((candidate) => firstLine.includes(candidate)) ?? ";";
    const [header, ...rows] = csvRows(text, delimiter);
    const names = header?.cells.map((name) => name.toLowerCase()) ?? [];
    const column = (name: string) => names.indexOf(name);
    const questions: QuestionInput[] = [];
    const invalidLines: number[] = [];
    if (column("frage") < 0 || column("antwort") < 0) return { questions, invalidLines, missingHeader: true };
    const hintColumns = names.flatMap((name, index) => (/^hinweis ?\d*$/.test(name) ? [index] : []));
    for (const { line, cells } of rows) {
        const value = (name: string) => cells[column(name)] ?? "";
        const parsed = questionSchema.safeParse({
            prompt: value("frage"),
            answer: value("antwort"),
            unit: value("einheit"),
            category: value("kategorie"),
            explanation: value("erklärung"),
            source: value("quelle"),
            hints: hintColumns.map((index) => cells[index] ?? "").filter(Boolean),
        });
        if (parsed.success) questions.push(parsed.data);
        else invalidLines.push(line);
    }
    return { questions, invalidLines, missingHeader: false };
}

// Semicolons and a byte order mark, so that Excel opens the file with the right columns and umlauts.
export function toQuestionCsv(questions: QuestionInput[]) {
    const cell = (value: string) => (/[";\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);
    const rows = questions.map((question) => [
        question.prompt,
        question.answer,
        question.unit,
        question.category,
        ...Array.from({ length: 6 }, (_, index) => question.hints[index] ?? ""),
        question.explanation,
        question.source,
    ]);
    return `\uFEFF${[CSV_HEADER, ...rows].map((row) => row.map(cell).join(";")).join("\r\n")}\r\n`;
}

export function categoryNames(defined: string[], questions: { category: string }[]) {
    return [...new Set([...defined, ...questions.map((question) => question.category)].filter(Boolean))].sort((a, b) =>
        a.localeCompare(b, "de"),
    );
}
