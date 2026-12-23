"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { parseQuestionLines, SAMPLE_QUESTIONS, type QuestionInput } from "@/lib/duel/questions";
import type { DuelQuestionRow } from "@/lib/supabase/database.types";
import { duelRequest } from "./request";

const EMPTY = { prompt: "", answer: "", unit: "", category: "", hints: "" };

export function QuestionLibrary({ initialQuestions }: { initialQuestions: DuelQuestionRow[] }) {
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

    const add = (list: QuestionInput[], success: string) => save("/api/duel/questions", "POST", { questions: list }, success);

    async function submit(event: React.FormEvent) {
        event.preventDefault();
        const question = { ...form, hints: form.hints.split("\n").map((hint) => hint.trim()).filter(Boolean) };
        const saved = editingId
            ? await save(`/api/duel/questions/${editingId}`, "PUT", question, "Frage gespeichert.")
            : await add([question], "Frage hinzugefügt.");
        if (saved) {
            setForm(EMPTY);
            setEditingId(null);
        }
    }

    async function importLines() {
        const { questions: parsed, invalidLines } = parseQuestionLines(bulk);
        if (invalidLines.length > 0) return setMessage(`Zeile ${invalidLines.join(", ")} ist unvollständig: mindestens "Frage | Antwort".`);
        if (parsed.length === 0) return setMessage("Nichts zu importieren.");
        if (await add(parsed, `${parsed.length} Fragen importiert.`)) setBulk("");
    }

    // The same format as the import box, as a backup or to hand to someone else.
    function exportLines() {
        const lines = questions.map((question) => [question.prompt, question.answer, question.unit, ...question.hints].map((part) => part.replace(/[|\r\n]+/g, " ")).join(" | "));
        const link = document.createElement("a");
        link.href = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" }));
        link.download = "schaetzfragen.txt";
        link.click();
        URL.revokeObjectURL(link.href);
    }

    const field = (name: keyof typeof EMPTY) => ({ value: form[name], onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [name]: event.target.value }) });
    const needle = filter.trim().toLowerCase();
    const visible = questions.filter((question) => !needle || `${question.prompt} ${question.category}`.toLowerCase().includes(needle));
    const known = new Set(questions.map((question) => question.prompt));
    const newSamples = SAMPLE_QUESTIONS.filter((question) => !known.has(question.prompt));

    return (
        <div className="duel-columns">
            <section>
                <form className="broadcast-panel duel-form" onSubmit={submit}>
                    <h2>{editingId ? "Frage bearbeiten" : "Neue Schätzfrage"}</h2>
                    <label>Frage<textarea required maxLength={500} rows={2} {...field("prompt")} /></label>
                    <div className="duel-form-row">
                        <label>Antwort<input required maxLength={100} {...field("answer")} /></label>
                        <label>Einheit<input maxLength={40} placeholder="Meter, Jahre ..." {...field("unit")} /></label>
                        <label>Kategorie<input maxLength={60} {...field("category")} /></label>
                    </div>
                    <label>Hinweise (einer pro Zeile, höchstens 6, in der Reihenfolge des Aufdeckens)<textarea rows={3} {...field("hints")} /></label>
                    <div className="duel-buttons">
                        <button className="broadcast-action" type="submit" disabled={busy}>{editingId ? "Speichern" : "Hinzufügen"}</button>
                        {editingId && <button className="back-link" type="button" onClick={() => { setEditingId(null); setForm(EMPTY); }}>Abbrechen</button>}
                    </div>
                </form>
                <div className="broadcast-panel duel-form">
                    <h2>Viele auf einmal</h2>
                    <label>Eine Frage pro Zeile: Frage | Antwort | Einheit | Hinweis 1 | Hinweis 2<textarea rows={5} value={bulk} onChange={(event) => setBulk(event.target.value)} /></label>
                    <div className="duel-buttons">
                        <button className="broadcast-action" type="button" disabled={busy || !bulk.trim()} onClick={() => void importLines()}>Importieren</button>
                        {newSamples.length > 0 && <button className="back-link" type="button" disabled={busy} onClick={() => void add(newSamples, "Beispielfragen geladen.")}>{newSamples.length} Beispielfragen laden</button>}
                        {questions.length > 0 && <button className="back-link" type="button" onClick={exportLines}>Alle als Datei sichern</button>}
                    </div>
                </div>
            </section>
            <section className="broadcast-panel duel-form">
                <h2>Bibliothek ({questions.length})</h2>
                {message && <p className="status-notice" role="status">{message}</p>}
                <input aria-label="Fragen suchen" placeholder="Suchen ..." value={filter} onChange={(event) => setFilter(event.target.value)} />
                <ul className="duel-list">
                    {visible.map((question) => (
                        <li key={question.id}>
                            <div>
                                <strong>{question.prompt}</strong>
                                <span>{question.answer} {question.unit} · {question.hints.length} {question.hints.length === 1 ? "Hinweis" : "Hinweise"}{question.category && ` · ${question.category}`}</span>
                            </div>
                            <button className="icon-button" type="button" aria-label={`Bearbeiten: ${question.prompt}`} onClick={() => { setEditingId(question.id); setForm({ prompt: question.prompt, answer: question.answer, unit: question.unit, category: question.category, hints: question.hints.join("\n") }); window.scrollTo({ top: 0, behavior: "smooth" }); }}><Pencil aria-hidden="true" /></button>
                            <button className="icon-button" type="button" aria-label={`Löschen: ${question.prompt}`} onClick={() => setDeleting(question)}><Trash2 aria-hidden="true" /></button>
                        </li>
                    ))}
                </ul>
                {questions.length === 0 && <p>Noch keine Fragen. Lege eine an oder lade die Beispiele.</p>}
            </section>
            {deleting && <ConfirmDialog title="Frage löschen?" message={deleting.prompt} confirmLabel="Löschen" onClose={() => setDeleting(null)} onConfirm={() => { void save(`/api/duel/questions/${deleting.id}`, "DELETE", undefined, "Frage gelöscht."); setDeleting(null); }} />}
        </div>
    );
}
