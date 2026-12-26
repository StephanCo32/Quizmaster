// The Host's items: what an item may hold, the CSV format, and a set to start with.
import { z } from "zod";
import { csvRows } from "@/lib/csv";
import { pictureUrlSchema } from "@/lib/admin/picture-url";

// A drawing that ships with the app, a picture from the web, or none.
export const itemPictureSchema = z.union([
    z.literal(""),
    z.string().regex(/^\/hammer\/[a-z0-9-]+\.svg$/),
    pictureUrlSchema,
]);

export const itemSchema = z.object({
    title: z.string().trim().min(1).max(120),
    description: z.string().trim().max(500).default(""),
    picture: itemPictureSchema.pipe(z.string().max(1000)).default(""),
    stars: z.number().min(0).max(5).multipleOf(0.5).default(0),
    ratings: z.number().int().min(0).max(100_000_000).default(0),
    // Whole euros.
    value: z.number().int().min(0).max(10_000_000),
    source: z.string().trim().max(500).default(""),
});
export type ItemInput = z.infer<typeof itemSchema>;

// "1.299,99 €" the German way, or a plain "1299.99", in whole euros; null when it is no price.
export function parseEuros(text: string) {
    let digits = text.replace(/[^\d.,]/g, "");
    if (digits.includes(",")) digits = digits.replace(/\./g, "").replace(",", ".");
    else if (/^\d{1,3}(\.\d{3})+$/.test(digits)) digits = digits.replace(/\./g, "");
    const value = Number(digits);
    return digits && Number.isFinite(value) ? Math.round(value) : null;
}

export const CSV_HEADER = ["Name", "Beschreibung", "Sterne", "Bewertungen", "Wert", "Bild-Link", "Quelle"];

export function parseItemCsv(input: string) {
    const text = input.replace(/^\uFEFF/, "").normalize("NFC");
    const firstLine = text.split("\n", 1)[0];
    const delimiter = [";", "\t", ","].find((candidate) => firstLine.includes(candidate)) ?? ";";
    const [header, ...rows] = csvRows(text, delimiter);
    const names = header?.cells.map((name) => name.toLowerCase()) ?? [];
    const items: ItemInput[] = [];
    const invalidLines: number[] = [];
    if (!names.includes("name") || !names.includes("wert")) return { items, invalidLines, missingHeader: true };
    for (const { line, cells } of rows) {
        const cell = (name: string) => cells[names.indexOf(name)] ?? "";
        const stars = Number(cell("sterne").replace(",", ".") || 0);
        const ratings = Number(cell("bewertungen").replace(/[.\s()]/g, "") || 0);
        const parsed = itemSchema.safeParse({
            title: cell("name"),
            description: cell("beschreibung"),
            picture: cell("bild-link"),
            stars: Math.round(stars * 2) / 2,
            ratings,
            value: parseEuros(cell("wert")) ?? undefined,
            source: cell("quelle"),
        });
        if (parsed.success) items.push(parsed.data);
        else invalidLines.push(line);
    }
    return { items, invalidLines, missingHeader: false };
}

// Semicolons and a byte order mark, so that Excel opens the file with the right columns and umlauts.
export function toItemCsv(items: ItemInput[]) {
    const cell = (value: string) => (/[";\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);
    const rows = items.map((item) => [
        item.title,
        item.description,
        String(item.stars).replace(".", ","),
        String(item.ratings),
        String(item.value),
        item.picture,
        item.source,
    ]);
    return `\uFEFF${[CSV_HEADER, ...rows].map((row) => row.map(cell).join(";")).join("\r\n")}\r\n`;
}

// Drawing, name, description, stars, ratings (both made up, for the show), price, where the price comes from.
// Prices looked up on 2026-12-26.
type Starter = [string, string, string, number, number, number, string];
const STARTERS: Starter[] = [
    [
        "uno",
        "Kartenspiel UNO",
        "Der Klassiker, der Freundschaften beendet. 112 Karten.",
        4.5,
        8421,
        13,
        "UVP laut Otto und Rossmann",
    ],
    [
        "casio",
        "Casio-Digitaluhr F-91W",
        "Seit 1989 fast unverändert. Kunstharzband, Alarm, Stoppuhr.",
        4.5,
        3110,
        20,
        "UVP laut giga.de",
    ],
    [
        "tamagotchi",
        "Tamagotchi Original",
        "Das Küken aus den 90ern, neu aufgelegt. Will ständig gefüttert werden.",
        3.5,
        954,
        25,
        "UVP laut giga.de",
    ],
    [
        "lamy",
        "Füller Lamy Safari",
        "Der Füller aus der Schulzeit, mit großem Metallclip.",
        4.5,
        2388,
        24,
        "Händlerpreis laut Preisvergleich heise.de",
    ],
    [
        "messer",
        "Schweizer Taschenmesser Classic SD",
        "Klinge, Schere, Feile, Zahnstocher. Passt an den Schlüsselbund.",
        5,
        6120,
        26,
        "Händlerpreis, je nach Shop 18 bis 30 €",
    ],
    [
        "zippo",
        "Zippo-Sturmfeuerzeug, gebürstet",
        "Klack. Das Geräusch kennt jeder. Ohne Benzin geliefert.",
        4,
        1502,
        28,
        "Händlerpreis laut eBay.de",
    ],
    [
        "espresso",
        "Espressokocher Moka Express, 3 Tassen",
        "Achteckig, aus Aluminium, für den Herd.",
        4,
        4771,
        29,
        "UVP laut Coolblue",
    ],
    [
        "monopoly",
        "Brettspiel Monopoly",
        "Schlossallee, Parkstraße und drei Stunden Streit.",
        4,
        2045,
        30,
        "UVP laut Baur",
    ],
    [
        "duden",
        "Duden, Die deutsche Rechtschreibung",
        "Die 29. Auflage, gebunden. 1.328 Seiten.",
        4.5,
        612,
        35,
        "Ladenpreis laut Duden-Verlagsvorschau",
    ],
    [
        "airtag",
        "Apple AirTag",
        "Ein Anhänger, der verlorene Schlüssel wiederfindet.",
        4.5,
        12903,
        35,
        "UVP laut Apple, Januar 2026",
    ],
    [
        "bobbycar",
        "Bobby-Car Classic in Rot",
        "Das Rutschauto aus Fürth. Flüsterreifen nicht inklusive.",
        5,
        7340,
        55,
        "UVP laut Lidl und babyartikel.de",
    ],
    [
        "becher",
        "Stanley Quencher, 1,18 Liter",
        "Der riesige Thermobecher mit Henkel und Strohhalm.",
        4,
        5218,
        55,
        "Preis im Stanley-Onlineshop",
    ],
    [
        "ticket",
        "Deutschlandticket, ein Monat",
        "Einen Monat lang mit Bus und Regionalbahn durchs Land.",
        2.5,
        37,
        63,
        "Monatspreis 2026 laut Bundesregierung",
    ],
    [
        "instax",
        "Sofortbildkamera Instax mini 12",
        "Knipsen, warten, wedeln. Filme kosten extra.",
        4.5,
        1876,
        90,
        "UVP laut MediaMarkt und Coolblue",
    ],
    [
        "grill",
        "Kugelgrill Smokey Joe, 37 cm",
        "Der kleine Holzkohlegrill zum Mitnehmen.",
        4.5,
        2930,
        90,
        "Preis auf weber.com",
    ],
    [
        "sandale",
        "Birkenstock Arizona",
        "Zwei Riemen, Korkfußbett, Birko-Flor. Ein Paar.",
        4,
        9087,
        100,
        "UVP laut Preisvergleich",
    ],
    [
        "konsole",
        "Nintendo Switch 2",
        "Die Konsole mit den abnehmbaren Controllern, ohne Spiel.",
        4.5,
        3456,
        500,
        "UVP seit September 2026",
    ],
    [
        "titanic",
        "LEGO Titanic",
        "Über 9.000 Teile. Aufbau: mehrere Wochenenden. Set 10294.",
        5,
        811,
        680,
        "UVP 679,99 € laut lego.com",
    ],
    [
        "thermomix",
        "Thermomix TM7",
        "Wiegt, rührt, kocht. Das Rezept-Abo kostet extra.",
        4,
        1290,
        1549,
        "Listenpreis bei Vorwerk",
    ],
];

export const STARTER_ITEMS: ItemInput[] = STARTERS.map(
    ([drawing, title, description, stars, ratings, value, source]) => ({
        title,
        description,
        picture: `/hammer/${drawing}.svg`,
        stars,
        ratings,
        value,
        source: `${source} (Stand Dez. 2026)`,
    }),
);
