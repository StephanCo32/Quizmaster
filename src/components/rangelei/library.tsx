"use client";

import { Pencil, Trash2, X } from "lucide-react";
import { useRef, useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { listSchema, parseListCsv, parseNumber, toListCsv, type ListInput } from "@/lib/rangelei/lists";
import type { RankListRow } from "@/lib/supabase/database.types";

type Row = { name: string; value: string };
const EMPTY = { id: "", title: "", top: "mehr", bottom: "weniger", unit: "", source: "", entries: [] as Row[] };
type Form = typeof EMPTY;
const rows = (entries: Row[]) => [
    ...entries,
    ...Array.from({ length: Math.max(1, 3 - entries.length) }, () => ({ name: "", value: "" })),
];

const asInput = (list: RankListRow): ListInput => ({
    title: list.title,
    top: list.top,
    bottom: list.bottom,
    unit: list.unit,
    source: list.source,
    entries: list.entries.map(({ name, value }) => ({ name, value })),
});

export function ListLibrary({ initial }: { initial: RankListRow[] }) {
    const [lists, setLists] = useState(initial);
    const [form, setForm] = useState<Form>({ ...EMPTY, entries: rows([]) });
    const [message, setMessage] = useState("");
    const [removing, setRemoving] = useState<RankListRow | null>(null);
    const [busy, setBusy] = useState(false);
    const editor = useRef<HTMLElement>(null);
    const fresh = () => setForm({ ...EMPTY, entries: rows([]) });

    async function send(path: string, method: string, body?: unknown) {
        setBusy(true);
        try {
            const response = await fetch(`/api/rangelei/lists${path}`, {
                method,
                headers: { "content-type": "application/json" },
                body: body ? JSON.stringify(body) : undefined,
            });
            if (!response.ok) throw new Error();
            setLists((await response.json()).lists);
            setMessage("");
            return true;
        } catch {
            setMessage("Das hat nicht geklappt. Bitte noch einmal versuchen.");
            return false;
        } finally {
            setBusy(false);
        }
    }

    async function save() {
        // Rows left entirely empty are not entries.
        const filled = form.entries.filter((entry) => entry.name.trim() || entry.value.trim());
        const parsed = listSchema.safeParse({
            ...form,
            entries: filled.map((entry) => ({ name: entry.name, value: parseNumber(entry.value) ?? undefined })),
        });
        if (!parsed.success) {
            const [field, index] = parsed.error.issues[0]?.path ?? [];
            return setMessage(
                field !== "entries"
                    ? "Bitte gib der Liste einen Namen."
                    : typeof index === "number"
                      ? `Eintrag ${index + 1} braucht einen Namen und eine Zahl.`
                      : "Eine Liste braucht mindestens 3 Einträge.",
            );
        }
        const saved = form.id
            ? await send(`/${form.id}`, "PUT", parsed.data)
            : await send("", "POST", { lists: [parsed.data] });
        if (saved) {
            fresh();
            setMessage(`„${parsed.data.title}“ gespeichert.`);
        }
    }

    async function importFile(file: File) {
        const bytes = await file.arrayBuffer();
        let text = new TextDecoder("utf-8").decode(bytes);
        // Older Excel saves CSV in the Windows code page.
        if (text.includes("\uFFFD")) text = new TextDecoder("windows-1252").decode(bytes);
        const { lists: found, invalidLines, shortLists, missingHeader } = parseListCsv(text);
        if (missingHeader) return setMessage("In der ersten Zeile fehlen die Spalten „Liste“, „Eintrag“ und „Wert“.");
        if (invalidLines.length) return setMessage(`Nichts übernommen. Bitte prüfe Zeile ${invalidLines.join(", ")}.`);
        if (shortLists.length)
            return setMessage(`Nichts übernommen. Zu kurz (unter 3 Einträge): ${shortLists.join(", ")}.`);
        if (!found.length) return setMessage("Die Datei enthält keine Listen.");
        if (await send("", "POST", { lists: found }))
            setMessage(found.length === 1 ? "1 Liste übernommen." : `${found.length} Listen übernommen.`);
    }

    function download() {
        const link = document.createElement("a");
        const csv = toListCsv(lists.map(asInput));
        link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
        link.download = "rangelei.csv";
        link.click();
        URL.revokeObjectURL(link.href);
    }

    const played = lists.filter((list) => list.played_at).length;
    const field = (key: "title" | "top" | "bottom" | "unit" | "source", label: string, max: number) => (
        <label>
            {label}
            <input
                required={key === "title"}
                maxLength={max}
                value={form[key]}
                onChange={(event) => setForm({ ...form, [key]: event.target.value })}
            />
        </label>
    );
    const setEntry = (index: number, change: Partial<Row>) =>
        setForm({ ...form, entries: form.entries.map((entry, i) => (i === index ? { ...entry, ...change } : entry)) });

    return (
        <>
            <div className="duel-title-row">
                <h1>Listen</h1>
                <div className="duel-buttons">
                    <label className="back-link rank-file">
                        CSV importieren
                        <input
                            type="file"
                            accept=".csv,text/csv"
                            disabled={busy}
                            onChange={(event) => {
                                const file = event.target.files?.[0];
                                if (file) void importFile(file);
                                event.target.value = "";
                            }}
                        />
                    </label>
                    <button className="back-link" type="button" onClick={download}>
                        CSV herunterladen
                    </button>
                    <button
                        className="back-link"
                        type="button"
                        disabled={busy || played === 0}
                        onClick={() => void send("", "DELETE")}
                    >
                        Alle wieder als neu
                    </button>
                </div>
            </div>
            {message && (
                <p className="status-notice" role="status">
                    {message}
                </p>
            )}
            <div className="rank-control">
                <section className="broadcast-panel duel-form">
                    <h2>
                        {lists.length} Listen, {lists.length - played} noch nicht gespielt
                    </h2>
                    <ul className="rank-picker" aria-label="Alle Listen">
                        {lists.map((list) => (
                            <li key={list.id}>
                                <span>
                                    <strong>{list.title}</strong>
                                    <small>
                                        {list.entries.length} Einträge{list.played_at && " · gespielt"}
                                    </small>
                                </span>
                                <button
                                    className="icon-button"
                                    type="button"
                                    aria-label={`Ändern: ${list.title}`}
                                    onClick={() => {
                                        setForm({
                                            id: list.id,
                                            title: list.title,
                                            top: list.top,
                                            bottom: list.bottom,
                                            unit: list.unit,
                                            source: list.source,
                                            entries: list.entries.map((entry) => ({
                                                name: entry.name,
                                                value: String(entry.value).replace(".", ","),
                                            })),
                                        });
                                        editor.current?.scrollIntoView({ block: "nearest" });
                                    }}
                                >
                                    <Pencil aria-hidden="true" />
                                </button>
                                <button
                                    className="icon-button"
                                    type="button"
                                    aria-label={`Löschen: ${list.title}`}
                                    onClick={() => setRemoving(list)}
                                >
                                    <Trash2 aria-hidden="true" />
                                </button>
                            </li>
                        ))}
                    </ul>
                </section>
                <section className="broadcast-panel duel-form" ref={editor}>
                    <h2>{form.id ? "Liste ändern" : "Neue Liste"}</h2>
                    <form
                        className="duel-form"
                        onSubmit={(event) => {
                            event.preventDefault();
                            void save();
                        }}
                    >
                        {field("title", "Name der Liste", 120)}
                        <div className="duel-form-row">
                            {field("top", "Oben steht", 30)}
                            {field("bottom", "Unten steht", 30)}
                            {field("unit", "Einheit", 20)}
                        </div>
                        {field("source", "Quelle (sieht nur der Host)", 500)}
                        <ul className="rank-entries">
                            {form.entries.map((entry, index) => (
                                <li key={index}>
                                    <input
                                        aria-label={`Eintrag ${index + 1}`}
                                        placeholder="Eintrag"
                                        maxLength={80}
                                        value={entry.name}
                                        onChange={(event) => setEntry(index, { name: event.target.value })}
                                    />
                                    <input
                                        aria-label={`Wert ${index + 1}`}
                                        placeholder="Wert"
                                        inputMode="decimal"
                                        value={entry.value}
                                        onChange={(event) => setEntry(index, { value: event.target.value })}
                                    />
                                    <button
                                        className="icon-button"
                                        type="button"
                                        aria-label={`Eintrag ${index + 1} entfernen`}
                                        onClick={() =>
                                            setForm({ ...form, entries: form.entries.filter((_, i) => i !== index) })
                                        }
                                    >
                                        <X aria-hidden="true" />
                                    </button>
                                </li>
                            ))}
                        </ul>
                        <button
                            className="back-link"
                            type="button"
                            onClick={() => setForm({ ...form, entries: [...form.entries, { name: "", value: "" }] })}
                        >
                            + Eintrag
                        </button>
                        <button className="broadcast-action" type="submit" disabled={busy}>
                            Speichern
                        </button>
                        {(form.id || form.title) && (
                            <button className="back-link" type="button" onClick={fresh}>
                                Abbrechen
                            </button>
                        )}
                    </form>
                </section>
            </div>
            {removing && (
                <ConfirmDialog
                    title="Liste löschen?"
                    message={removing.title}
                    confirmLabel="Löschen"
                    cancelLabel="Zurück"
                    onClose={() => setRemoving(null)}
                    onConfirm={() => {
                        void send(`/${removing.id}`, "DELETE");
                        setRemoving(null);
                    }}
                />
            )}
        </>
    );
}
