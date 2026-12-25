"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
    categoryNames,
    parseQuestionCsv,
    parseQuestionLines,
    SAMPLE_QUESTIONS,
    toQuestionCsv,
    type QuestionInput,
} from "@/lib/duel/questions";
import type { DuelQuestionRow } from "@/lib/supabase/database.types";
import { duelRequest } from "./request";

const EMPTY = { prompt: "", answer: "", unit: "", category: "", hints: "", explanation: "", source: "" };

function Categories({
    names,
    counts,
    busy,
    change,
}: {
    names: string[];
    counts: Map<string, number>;
    busy: boolean;
    change: (from?: string, to?: string) => Promise<boolean>;
}) {
    const [name, setName] = useState("");
    const [removing, setRemoving] = useState<string | null>(null);
    function rename(from: string) {
        const to = window.prompt("Neuer Name der Kategorie:", from)?.trim();
        if (to && to !== from) void change(from, to.slice(0, 60));
    }
    return (
        <div className="broadcast-panel duel-form">
            <h2>Kategorien ({names.length})</h2>
            <form
                className="duel-buttons"
                onSubmit={(event) => {
                    event.preventDefault();
                    if (name.trim())
                        void change(undefined, name.trim()).then((saved) => {
                            if (saved) setName("");
                        });
                }}
            >
                <input
                    aria-label="Neue Kategorie"
                    placeholder="Neue Kategorie"
                    maxLength={60}
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                />
                <button className="broadcast-action" type="submit" disabled={busy || !name.trim()}>
                    Anlegen
                </button>
            </form>
            <ul className="duel-list">
                {names.map((category) => (
                    <li key={category}>
                        <div>
                            <strong>{category}</strong>
                            <span>{counts.get(category) ?? 0} Fragen</span>
                        </div>
                        <button
                            className="icon-button"
                            type="button"
                            aria-label={`Umbenennen: ${category}`}
                            disabled={busy}
                            onClick={() => rename(category)}
                        >
                            <Pencil aria-hidden="true" />
                        </button>
                        <button
                            className="icon-button"
                            type="button"
                            aria-label={`Kategorie löschen: ${category}`}
                            disabled={busy}
                            onClick={() => setRemoving(category)}
                        >
                            <Trash2 aria-hidden="true" />
                        </button>
                    </li>
                ))}
            </ul>
            {removing && (
                <ConfirmDialog
                    title="Kategorie löschen?"
                    message={`${removing}: Die Fragen bleiben, sie haben dann keine Kategorie.`}
                    confirmLabel="Löschen"
                    onClose={() => setRemoving(null)}
                    onConfirm={() => {
                        void change(removing);
                        setRemoving(null);
                    }}
                />
            )}
        </div>
    );
}

export function QuestionLibrary({
    initialQuestions,
    initialCategories,
}: {
    initialQuestions: DuelQuestionRow[];
    initialCategories: string[];
}) {
    const [defined, setDefined] = useState(initialCategories);
    const [questions, setQuestions] = useState(initialQuestions);
    const [form, setForm] = useState(EMPTY);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [bulk, setBulk] = useState("");
    const [filter, setFilter] = useState("");
    const [message, setMessage] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [deleting, setDeleting] = useState<DuelQuestionRow | null>(null);

    async function save(url: string, method: string, body: unknown, success: string) {
        setBusy(true);
        setMessage(null);
        try {
            const result = await duelRequest<{ questions: DuelQuestionRow[] }>(url, method, body);
            setQuestions(result.questions);
            setMessage(success);
            return true;
        } catch (error) {
            setMessage((error as Error).message);
            return false;
        } finally {
            setBusy(false);
        }
    }

    async function changeCategory(from?: string, to?: string) {
        setBusy(true);
        setMessage(null);
        try {
            const result = await duelRequest<{ categories: string[]; questions: DuelQuestionRow[] }>(
                "/api/duel/categories",
                "POST",
                { from, to },
            );
            setDefined(result.categories);
            setQuestions(result.questions);
            return true;
        } catch (error) {
            setMessage((error as Error).message);
            return false;
        } finally {
            setBusy(false);
        }
    }

    const add = (list: QuestionInput[], success: string) =>
        save("/api/duel/questions", "POST", { questions: list }, success);

    async function submit(event: React.FormEvent) {
        event.preventDefault();
        const question = {
            ...form,
            hints: form.hints
                .split("\n")
                .map((hint) => hint.trim())
                .filter(Boolean),
        };
        const saved = editingId
            ? await save(`/api/duel/questions/${editingId}`, "PUT", question, "Frage gespeichert.")
            : await add([question], "Frage hinzugefügt.");
        if (saved) {
            setForm(EMPTY);
            setEditingId(null);
        }
    }

    // Importing the same list or file twice must not double the library.
    function unknown(list: QuestionInput[]) {
        const seen = new Set(questions.map((question) => question.prompt));
        return list.filter((question) => !seen.has(question.prompt) && seen.add(question.prompt));
    }

    async function importLines() {
        const { questions: parsed, invalidLines } = parseQuestionLines(bulk);
        if (invalidLines.length > 0)
            return setMessage(`Zeile ${invalidLines.join(", ")} ist unvollständig: mindestens "Frage | Antwort".`);
        if (parsed.length === 0) return setMessage("Nichts zu importieren.");
        const fresh = unknown(parsed);
        if (fresh.length === 0) return setMessage("Diese Fragen sind schon vorhanden.");
        const skipped = parsed.length - fresh.length;
        if (
            await add(
                fresh,
                `${fresh.length} ${fresh.length === 1 ? "Frage" : "Fragen"} importiert${skipped ? `, ${skipped} schon vorhandene übersprungen` : ""}.`,
            )
        )
            setBulk("");
    }

    async function importCsv(input: HTMLInputElement) {
        const file = input.files?.[0];
        // Cleared so that the corrected file can be chosen again.
        const done = (text?: string) => {
            input.value = "";
            if (text) setMessage(text);
        };
        if (!file) return;
        const bytes = await file.arrayBuffer();
        let text: string;
        try {
            text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
        } catch {
            // Excel's plain "CSV" is not UTF-8.
            text = new TextDecoder("windows-1252").decode(bytes);
        }
        const { questions: parsed, invalidLines, missingHeader } = parseQuestionCsv(text);
        if (missingHeader)
            return done('Die erste Zeile muss die Spaltennamen enthalten, mindestens "Frage" und "Antwort".');
        if (invalidLines.length > 0)
            return done(
                `Nichts importiert. Bitte Zeile ${invalidLines.slice(0, 10).join(", ")} prüfen: Frage und Antwort sind Pflicht, höchstens 6 Hinweise, keine überlangen Texte.`,
            );
        const fresh = unknown(parsed);
        if (parsed.length === 0) return done("Die Datei enthält keine Fragen.");
        if (fresh.length === 0) return done("Alle Fragen aus der Datei sind schon vorhanden.");
        if (fresh.length > 1000) return done("Höchstens 1000 neue Fragen pro Datei.");
        const skipped = parsed.length - fresh.length;
        await add(
            fresh,
            `${fresh.length} ${fresh.length === 1 ? "Frage" : "Fragen"} importiert${skipped ? `, ${skipped} schon vorhandene übersprungen` : ""}.`,
        );
        done();
    }

    function download(name: string, list: QuestionInput[]) {
        const link = document.createElement("a");
        link.href = URL.createObjectURL(new Blob([toQuestionCsv(list)], { type: "text/csv;charset=utf-8" }));
        link.download = name;
        link.click();
        URL.revokeObjectURL(link.href);
    }

    const field = (name: keyof typeof EMPTY) => ({
        value: form[name],
        onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
            setForm({ ...form, [name]: event.target.value }),
    });
    const needle = filter.trim().toLowerCase();
    const visible = questions.filter(
        (question) => !needle || `${question.prompt} ${question.category}`.toLowerCase().includes(needle),
    );
    const names = categoryNames(defined, questions);
    const counts = new Map<string, number>();
    for (const question of questions) counts.set(question.category, (counts.get(question.category) ?? 0) + 1);
    const known = new Set(questions.map((question) => question.prompt));
    const newSamples = SAMPLE_QUESTIONS.filter((question) => !known.has(question.prompt));

    return (
        <div className="duel-columns">
            <section>
                <form className="broadcast-panel duel-form" onSubmit={submit}>
                    <h2>{editingId ? "Frage bearbeiten" : "Neue Schätzfrage"}</h2>
                    <label>
                        Frage
                        <textarea required maxLength={500} rows={2} {...field("prompt")} />
                    </label>
                    <div className="duel-form-row">
                        <label>
                            Antwort
                            <input required maxLength={100} {...field("answer")} />
                        </label>
                        <label>
                            Einheit
                            <input maxLength={40} placeholder="Meter, Jahre ..." {...field("unit")} />
                        </label>
                        <label>
                            Kategorie
                            <input maxLength={60} list="duel-categories" {...field("category")} />
                        </label>
                        <datalist id="duel-categories">
                            {names.map((name) => (
                                <option key={name} value={name} />
                            ))}
                        </datalist>
                    </div>
                    <label>
                        Hinweise (einer pro Zeile, höchstens 6, in der Reihenfolge des Aufdeckens)
                        <textarea rows={3} {...field("hints")} />
                    </label>
                    <label>
                        Erklärung für dich als Host (optional)
                        <textarea rows={3} maxLength={1000} {...field("explanation")} />
                    </label>
                    <label>
                        Quelle (Link oder Text, optional)
                        <input maxLength={500} {...field("source")} />
                    </label>
                    <div className="duel-buttons">
                        <button className="broadcast-action" type="submit" disabled={busy}>
                            {editingId ? "Speichern" : "Hinzufügen"}
                        </button>
                        {editingId && (
                            <button
                                className="back-link"
                                type="button"
                                onClick={() => {
                                    setEditingId(null);
                                    setForm(EMPTY);
                                }}
                            >
                                Abbrechen
                            </button>
                        )}
                    </div>
                </form>
                <Categories names={names} counts={counts} busy={busy} change={changeCategory} />
                <div className="broadcast-panel duel-form">
                    <h2>CSV-Datei</h2>
                    <p className="duel-tile-note">
                        Eine Zeile pro Frage. Spalten: Frage, Antwort, Einheit, Kategorie, Hinweis 1 bis 6, Erklärung,
                        Quelle. In Excel als „CSV“ speichern.
                    </p>
                    <label>
                        CSV importieren
                        <input
                            type="file"
                            accept=".csv,text/csv"
                            disabled={busy}
                            onChange={(event) => void importCsv(event.target)}
                        />
                    </label>
                    <div className="duel-buttons">
                        <button
                            className="back-link"
                            type="button"
                            onClick={() => download("fragen-vorlage.csv", SAMPLE_QUESTIONS.slice(0, 2))}
                        >
                            Vorlage herunterladen
                        </button>
                        {questions.length > 0 && (
                            <button
                                className="back-link"
                                type="button"
                                onClick={() => download("schaetzfragen.csv", questions)}
                            >
                                Alle als CSV sichern
                            </button>
                        )}
                    </div>
                </div>
                <div className="broadcast-panel duel-form">
                    <h2>Viele auf einmal</h2>
                    <label>
                        Eine Frage pro Zeile: Frage | Antwort | Einheit | Hinweis 1 | Hinweis 2
                        <textarea rows={5} value={bulk} onChange={(event) => setBulk(event.target.value)} />
                    </label>
                    <div className="duel-buttons">
                        <button
                            className="broadcast-action"
                            type="button"
                            disabled={busy || !bulk.trim()}
                            onClick={() => void importLines()}
                        >
                            Importieren
                        </button>
                        {newSamples.length > 0 && (
                            <button
                                className="back-link"
                                type="button"
                                disabled={busy}
                                onClick={() => void add(newSamples, "Beispielfragen geladen.")}
                            >
                                {newSamples.length} Beispielfragen laden
                            </button>
                        )}
                    </div>
                </div>
            </section>
            <section className="broadcast-panel duel-form">
                <h2>Bibliothek ({questions.length})</h2>
                {message && (
                    <p className="status-notice" role="status">
                        {message}
                    </p>
                )}
                {questions.some((question) => question.played_at) && (
                    <div className="duel-buttons">
                        <span>{questions.filter((question) => question.played_at).length} schon gespielt</span>
                        <button
                            className="back-link"
                            type="button"
                            disabled={busy}
                            onClick={() =>
                                void save(
                                    "/api/duel/questions/played",
                                    "DELETE",
                                    undefined,
                                    "Alle Fragen sind wieder frisch.",
                                )
                            }
                        >
                            Gespielt zurücksetzen
                        </button>
                    </div>
                )}
                <input
                    aria-label="Fragen suchen"
                    placeholder="Suchen ..."
                    value={filter}
                    onChange={(event) => setFilter(event.target.value)}
                />
                <ul className="duel-list">
                    {visible.map((question) => (
                        <li key={question.id}>
                            <div>
                                <strong>{question.prompt}</strong>
                                <span>
                                    {question.answer} {question.unit} · {question.hints.length}{" "}
                                    {question.hints.length === 1 ? "Hinweis" : "Hinweise"}
                                    {question.category && ` · ${question.category}`}
                                    {question.explanation && " · mit Erklärung"}
                                    {question.played_at && " · schon gespielt"}
                                </span>
                            </div>
                            <button
                                className="icon-button"
                                type="button"
                                aria-label={`Bearbeiten: ${question.prompt}`}
                                onClick={() => {
                                    setEditingId(question.id);
                                    setForm({
                                        prompt: question.prompt,
                                        answer: question.answer,
                                        unit: question.unit,
                                        category: question.category,
                                        hints: question.hints.join("\n"),
                                        explanation: question.explanation,
                                        source: question.source,
                                    });
                                    window.scrollTo({ top: 0, behavior: "smooth" });
                                }}
                            >
                                <Pencil aria-hidden="true" />
                            </button>
                            <button
                                className="icon-button"
                                type="button"
                                aria-label={`Löschen: ${question.prompt}`}
                                onClick={() => setDeleting(question)}
                            >
                                <Trash2 aria-hidden="true" />
                            </button>
                        </li>
                    ))}
                </ul>
                {questions.length === 0 && <p>Noch keine Fragen. Lege eine an oder lade die Beispiele.</p>}
            </section>
            {deleting && (
                <ConfirmDialog
                    title="Frage löschen?"
                    message={deleting.prompt}
                    confirmLabel="Löschen"
                    onClose={() => setDeleting(null)}
                    onConfirm={() => {
                        void save(`/api/duel/questions/${deleting.id}`, "DELETE", undefined, "Frage gelöscht.");
                        setDeleting(null);
                    }}
                />
            )}
        </div>
    );
}
