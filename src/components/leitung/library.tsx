"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { parseTopicCsv, topicSchema, toTopicCsv, type TopicInput } from "@/lib/leitung/topics";
import type { CallTopicRow } from "@/lib/supabase/database.types";

const EMPTY = { id: "", title: "", terms: "", source: "" };

export function TopicLibrary({ initial }: { initial: CallTopicRow[] }) {
    const [topics, setTopics] = useState(initial);
    const [form, setForm] = useState(EMPTY);
    const [message, setMessage] = useState("");
    const [removing, setRemoving] = useState<CallTopicRow | null>(null);
    const [busy, setBusy] = useState(false);

    async function send(path: string, method: string, body?: unknown) {
        setBusy(true);
        try {
            const response = await fetch(`/api/leitung/topics${path}`, {
                method,
                headers: { "content-type": "application/json" },
                body: body ? JSON.stringify(body) : undefined,
            });
            if (!response.ok) throw new Error();
            setTopics((await response.json()).topics);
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
        const parsed = topicSchema.safeParse({
            title: form.title,
            terms: form.terms
                .split("\n")
                .map((term) => term.trim())
                .filter(Boolean),
            source: form.source,
        });
        if (!parsed.success) return setMessage("Ein Thema braucht 1 bis 8 Begriffe mit höchstens 30 Zeichen.");
        const saved = form.id
            ? await send(`/${form.id}`, "PUT", parsed.data)
            : await send("", "POST", { topics: [parsed.data] });
        if (saved) setForm(EMPTY);
    }

    async function importFile(file: File) {
        const bytes = await file.arrayBuffer();
        let text = new TextDecoder("utf-8").decode(bytes);
        // Older Excel saves CSV in the Windows code page.
        if (text.includes("\uFFFD")) text = new TextDecoder("windows-1252").decode(bytes);
        const { topics: found, invalidLines, missingHeader } = parseTopicCsv(text);
        if (missingHeader) return setMessage("In der ersten Zeile fehlen die Spalten „Thema“ und „Begriff 1“.");
        if (invalidLines.length) return setMessage(`Nichts übernommen. Bitte prüfe Zeile ${invalidLines.join(", ")}.`);
        if (!found.length) return setMessage("Die Datei enthält keine Themen.");
        if (await send("", "POST", { topics: found })) setMessage(`${found.length} Themen übernommen.`);
    }

    function download(list: TopicInput[]) {
        const link = document.createElement("a");
        link.href = URL.createObjectURL(new Blob([toTopicCsv(list)], { type: "text/csv;charset=utf-8" }));
        link.download = "heisse-leitung-themen.csv";
        link.click();
        URL.revokeObjectURL(link.href);
    }

    const played = topics.filter((topic) => topic.played_at).length;

    return (
        <>
            <div className="duel-title-row">
                <h1>Themen</h1>
                <div className="duel-buttons">
                    <label className="back-link hl-file">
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
                    <button className="back-link" type="button" onClick={() => download(topics)}>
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
            <div className="hl-control">
                <section className="broadcast-panel duel-form">
                    <h2>
                        {topics.length} Themen, {topics.length - played} noch nicht gespielt
                    </h2>
                    <ul className="hl-topics">
                        {topics.map((topic) => (
                            <li key={topic.id}>
                                <span>
                                    <strong>{topic.title}</strong>
                                    <small>{topic.terms.join(", ")}</small>
                                    {topic.source && <small>Quelle: {topic.source}</small>}
                                </span>
                                <span>
                                    {topic.played_at && <small>gespielt</small>}
                                    <button
                                        className="icon-button"
                                        type="button"
                                        aria-label={`Ändern: ${topic.title}`}
                                        onClick={() =>
                                            setForm({
                                                id: topic.id,
                                                title: topic.title,
                                                terms: topic.terms.join("\n"),
                                                source: topic.source,
                                            })
                                        }
                                    >
                                        <Pencil aria-hidden="true" />
                                    </button>
                                    <button
                                        className="icon-button"
                                        type="button"
                                        aria-label={`Löschen: ${topic.title}`}
                                        onClick={() => setRemoving(topic)}
                                    >
                                        <Trash2 aria-hidden="true" />
                                    </button>
                                </span>
                            </li>
                        ))}
                    </ul>
                </section>
                <section className="broadcast-panel duel-form hl-editor">
                    <h2>{form.id ? "Thema ändern" : "Neues Thema"}</h2>
                    <form
                        className="duel-form"
                        onSubmit={(event) => {
                            event.preventDefault();
                            void save();
                        }}
                    >
                        <label>
                            Thema
                            <input
                                required
                                maxLength={80}
                                value={form.title}
                                onChange={(event) => setForm({ ...form, title: event.target.value })}
                            />
                        </label>
                        <label>
                            Begriffe, einer pro Zeile (der letzte ist am meisten wert)
                            <textarea
                                required
                                rows={8}
                                value={form.terms}
                                onChange={(event) => setForm({ ...form, terms: event.target.value })}
                            />
                        </label>
                        <label>
                            Quelle oder Beschreibung (nur für dich)
                            <input
                                maxLength={500}
                                value={form.source}
                                onChange={(event) => setForm({ ...form, source: event.target.value })}
                            />
                        </label>
                        <button className="broadcast-action" type="submit" disabled={busy}>
                            Speichern
                        </button>
                        {form.id && (
                            <button className="back-link" type="button" onClick={() => setForm(EMPTY)}>
                                Abbrechen
                            </button>
                        )}
                    </form>
                </section>
            </div>
            {removing && (
                <ConfirmDialog
                    title="Thema löschen?"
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
