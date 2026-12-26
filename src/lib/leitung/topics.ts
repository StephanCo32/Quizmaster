// The Host's topics: what a topic may hold, the CSV format, and a set to start with.
import { z } from "zod";
import { csvRows } from "@/lib/duel/questions";

export const topicSchema = z.object({
    title: z.string().trim().min(1).max(80),
    // In this order the money rises: the last word is worth most.
    terms: z.array(z.string().trim().min(1).max(30)).min(1).max(8),
    source: z.string().trim().max(500).default(""),
});
export type TopicInput = z.infer<typeof topicSchema>;

export const CSV_HEADER = ["Thema", ...Array.from({ length: 8 }, (_, i) => `Begriff ${i + 1}`), "Quelle"];

export function parseTopicCsv(input: string) {
    const text = input.replace(/^\uFEFF/, "").normalize("NFC");
    const firstLine = text.split("\n", 1)[0];
    const delimiter = [";", "\t", ","].find((candidate) => firstLine.includes(candidate)) ?? ";";
    const [header, ...rows] = csvRows(text, delimiter);
    const names = header?.cells.map((name) => name.toLowerCase()) ?? [];
    const title = names.indexOf("thema");
    const terms = names.flatMap((name, i) => (/^begriff ?\d*$/.test(name) ? [i] : []));
    const topics: TopicInput[] = [];
    const invalidLines: number[] = [];
    if (title < 0 || terms.length === 0) return { topics, invalidLines, missingHeader: true };
    for (const { line, cells } of rows) {
        const parsed = topicSchema.safeParse({
            title: cells[title] ?? "",
            terms: terms.map((i) => cells[i] ?? "").filter(Boolean),
            source: cells[names.indexOf("quelle")] ?? "",
        });
        if (parsed.success) topics.push(parsed.data);
        else invalidLines.push(line);
    }
    return { topics, invalidLines, missingHeader: false };
}

// Semicolons and a byte order mark, so that Excel opens the file with the right columns and umlauts.
export function toTopicCsv(topics: TopicInput[]) {
    const cell = (value: string) => (/[";\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value);
    const rows = topics.map((topic) => [
        topic.title,
        ...Array.from({ length: 8 }, (_, i) => topic.terms[i] ?? ""),
        topic.source,
    ]);
    return `\uFEFF${[CSV_HEADER, ...rows].map((row) => row.map(cell).join(";")).join("\r\n")}\r\n`;
}

export const STARTER_TOPICS: TopicInput[] = `
Vogel mit 2 „H“ im Namen: Rotkehlchen, Schwarzspecht, Haubentaucher, Haubenlerche, Hausrotschwanz, Habicht
Tier mit genau 3 Buchstaben: Kuh, Hai, Reh, Aal, Uhu, Gnu
Obst, das mit „A“ beginnt: Apfel, Ananas, Aprikose, Avocado, Acerola, Aronia
Land mit genau 4 Buchstaben: Peru, Iran, Kuba, Irak, Mali, Laos
Märchen der Brüder Grimm: Rotkäppchen, Aschenputtel, Frau Holle, Rumpelstilzchen, Der Froschkönig, Die Bremer Stadtmusikanten
Planet unseres Sonnensystems: Mars, Venus, Jupiter, Saturn, Merkur, Neptun
Hauptstadt in Europa mit „B“: Berlin, Brüssel, Budapest, Belgrad, Bukarest, Bratislava
Instrument mit Saiten: Gitarre, Geige, Harfe, Cello, Banjo, Zither
Käsesorte: Gouda, Mozzarella, Parmesan, Camembert, Emmentaler, Harzer
Findet man im Badezimmer: Seife, Handtuch, Zahnbürste, Spiegel, Föhn, Wattestäbchen
Körperteil mit genau 4 Buchstaben: Hand, Nase, Bein, Knie, Hals, Kinn
Deutsches Bundesland: Bayern, Hessen, Sachsen, Berlin, Bremen, Saarland
Automarke aus Japan: Toyota, Honda, Mazda, Nissan, Suzuki, Subaru
Baum im deutschen Wald: Eiche, Buche, Fichte, Birke, Kiefer, Lärche
Belag auf der Pizza: Salami, Schinken, Pilze, Thunfisch, Ananas, Sardellen
Farbe mit genau 4 Buchstaben: Blau, Gelb, Grün, Rosa, Lila, Gold
Hält Winterschlaf: Igel, Fledermaus, Murmeltier, Siebenschläfer, Hamster, Haselmaus
Beruf, der mit „K“ beginnt: Koch, Kellner, Kaufmann, Konditor, Kapitän, Kürschner
Sportart mit Ball: Fußball, Tennis, Handball, Basketball, Volleyball, Wasserball
Gemüse aus der Erde: Kartoffel, Karotte, Radieschen, Rote Bete, Pastinake, Schwarzwurzel
Fluss in Deutschland: Rhein, Elbe, Donau, Main, Weser, Isar
Süßes vom Kiosk: Lutscher, Lakritz, Gummibärchen, Brause, Schaumzucker, Esspapier
Wort, das mit „Haus“ beginnt: Haustür, Hausschuh, Hausmeister, Hausaufgabe, Hausmann, Hausfriedensbruch
Stadt in Deutschland mit „Z“: Zwickau, Zittau, Zweibrücken, Zeitz, Zerbst, Zella-Mehlis
Tier mit 2 „F“ im Namen: Affe, Giraffe, Mufflon, Löffler, Kampffisch
Tier mit 2 „K“ im Namen: Kakadu, Krokodil, Küken, Kolkrabe, Nacktschnecke
Obst, das mit „B“ beginnt: Banane, Birne, Brombeere, Blaubeere, Boysenbeere, Berberitze
Gewürz im Regal: Pfeffer, Zimt, Muskat, Kümmel, Safran, Kardamom
Werkzeug aus dem Keller: Hammer, Säge, Zange, Bohrer, Feile, Wasserwaage
Tier auf dem Bauernhof: Kuh, Schwein, Huhn, Schaf, Ziege, Pferd
Kleidung, die mit „S“ beginnt: Socke, Schal, Sakko, Strumpfhose, Slip, Schlafanzug
Gerät in der Küche: Mixer, Toaster, Herd, Schneebesen, Sparschäler, Nudelholz
Damit kommt man von A nach B: Bus, Straßenbahn, Fahrrad, Fähre, Seilbahn, Tretroller
Essen aus Italien: Pizza, Lasagne, Risotto, Tiramisu, Gnocchi, Carbonara
Kleines Tier mit 6 Beinen: Biene, Ameise, Wespe, Libelle, Marienkäfer, Grille
Sternzeichen: Löwe, Waage, Stier, Fische, Skorpion, Widder
Liegt im Büro herum: Schere, Locher, Tacker, Büroklammer, Radiergummi, Textmarker
Sieht man am Strand: Sand, Muschel, Handtuch, Sonnenschirm, Strandkorb, Qualle
Gibt es auf dem Weihnachtsmarkt: Glühwein, Lebkuchen, Bratwurst, Gebrannte Mandeln, Karussell, Christstollen
Blume im Strauß: Rose, Tulpe, Nelke, Lilie, Dahlie, Sonnenblume
`
    .trim()
    .split("\n")
    .map((line) => {
        const [title, terms] = line.split(": ");
        return { title, terms: terms.split(", "), source: "" };
    });
