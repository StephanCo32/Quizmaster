"use client";

import { Pencil, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { bookmarklet, fromAmazon, IMPORT_KEY } from "@/lib/hammer/amazon";
import { itemSchema, parseEuros, parseItemCsv, toItemCsv, type ItemInput } from "@/lib/hammer/items";
import type { HammerItemRow } from "@/lib/supabase/database.types";
import { shrinkPicture } from "@/lib/ui/shrink-picture";
import { euro, ItemPicture, Stars } from "./parts";

const EMPTY = { id: "", title: "", description: "", picture: "", stars: 0, ratings: "", value: "", source: "" };
type Form = typeof EMPTY;

const asInput = (item: HammerItemRow): ItemInput => ({
    title: item.title,
    description: item.description,
    picture: item.picture,
    stars: Number(item.stars),
    ratings: item.ratings,
    value: item.value,
    source: item.source,
});

export function ItemLibrary({ initial }: { initial: HammerItemRow[] }) {
    const [items, setItems] = useState(initial);
    const [form, setForm] = useState<Form>(EMPTY);
    const [message, setMessage] = useState("");
    const [removing, setRemoving] = useState<HammerItemRow | null>(null);
    const [busy, setBusy] = useState(false);
    const editor = useRef<HTMLElement>(null);

    // The bookmarklet hands over a product in the address.
    useEffect(() => {
        const take = () => {
            if (!window.location.hash.startsWith(IMPORT_KEY)) return;
            const found = fromAmazon(window.location.hash);
            window.history.replaceState(null, "", window.location.pathname);
            if (!found) return setMessage("Von der Amazon-Seite kam nichts Lesbares an.");
            setForm({
                ...EMPTY,
                ...found,
                ratings: String(found.ratings ?? ""),
                value: String(found.value ?? ""),
            });
            setMessage(
                found.value === undefined
                    ? "Von Amazon übernommen, aber ohne Preis. Bitte den Wert eintragen und speichern."
                    : "Von Amazon übernommen. Bitte prüfen und speichern.",
            );
            editor.current?.scrollIntoView({ block: "nearest" });
        };
        const timer = window.setTimeout(take, 0);
        window.addEventListener("hashchange", take);
        return () => {
            window.clearTimeout(timer);
            window.removeEventListener("hashchange", take);
        };
    }, []);

    async function send(path: string, method: string, body?: unknown) {
        setBusy(true);
        try {
            const response = await fetch(`/api/hammer/items${path}`, {
                method,
                headers: { "content-type": "application/json" },
                body: body ? JSON.stringify(body) : undefined,
            });
            if (!response.ok) throw new Error();
            setItems((await response.json()).items);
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
        const parsed = itemSchema.safeParse({
            ...form,
            ratings: Number(form.ratings.replace(/[.\s]/g, "") || 0),
            value: parseEuros(form.value) ?? undefined,
        });
        if (!parsed.success) {
            const field = parsed.error.issues[0]?.path[0];
            return setMessage(
                field === "picture"
                    ? "Der Bild-Link muss mit https:// beginnen."
                    : field === "value"
                      ? "Bitte den Wert in Euro eintragen."
                      : "Bitte prüfe die Angaben.",
            );
        }
        const saved = form.id
            ? await send(`/${form.id}`, "PUT", parsed.data)
            : await send("", "POST", { items: [parsed.data] });
        if (saved) {
            setForm(EMPTY);
            setMessage(`„${parsed.data.title}“ gespeichert.`);
        }
    }

    async function upload(file: File) {
        setBusy(true);
        try {
            const body = new FormData();
            body.append("file", new File([await shrinkPicture(file)], "gegenstand.jpg", { type: "image/jpeg" }));
            const response = await fetch("/api/hammer/pictures", { method: "POST", body });
            if (!response.ok) throw new Error();
            const { pictureUrl } = await response.json();
            setForm((current) => ({ ...current, picture: pictureUrl }));
            setMessage("");
        } catch {
            setMessage("Das Foto konnte nicht hochgeladen werden.");
        } finally {
            setBusy(false);
        }
    }

    async function importFile(file: File) {
        const bytes = await file.arrayBuffer();
        let text = new TextDecoder("utf-8").decode(bytes);
        // Older Excel saves CSV in the Windows code page.
        if (text.includes("\uFFFD")) text = new TextDecoder("windows-1252").decode(bytes);
        const { items: found, invalidLines, missingHeader } = parseItemCsv(text);
        if (missingHeader) return setMessage("In der ersten Zeile fehlen die Spalten „Name“ und „Wert“.");
        if (invalidLines.length) return setMessage(`Nichts übernommen. Bitte prüfe Zeile ${invalidLines.join(", ")}.`);
        if (!found.length) return setMessage("Die Datei enthält keine Gegenstände.");
        if (await send("", "POST", { items: found })) setMessage(`${found.length} Gegenstände übernommen.`);
    }

    function download() {
        const link = document.createElement("a");
        const csv = toItemCsv(items.map(asInput));
        link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
        link.download = "unter-dem-hammer.csv";
        link.click();
        URL.revokeObjectURL(link.href);
    }

    const played = items.filter((item) => item.played_at).length;

    return (
        <>
            <div className="duel-title-row">
                <h1>Gegenstände</h1>
                <div className="duel-buttons">
                    <label className="back-link ham-file">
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
            <div className="ham-control">
                <section className="broadcast-panel duel-form">
                    <h2>
                        {items.length} Gegenstände, {items.length - played} noch nicht versteigert
                    </h2>
                    <ul className="ham-items">
                        {items.map((item) => (
                            <li key={item.id}>
                                <ItemPicture src={item.picture} />
                                <span>
                                    <strong>{item.title}</strong>
                                    <Stars stars={Number(item.stars)} ratings={item.ratings} />
                                    <small>
                                        {euro(item.value)}
                                        {item.played_at && " · versteigert"}
                                    </small>
                                </span>
                                <button
                                    className="icon-button"
                                    type="button"
                                    aria-label={`Ändern: ${item.title}`}
                                    onClick={() => {
                                        setForm({
                                            ...asInput(item),
                                            id: item.id,
                                            ratings: String(item.ratings),
                                            value: String(item.value),
                                        });
                                        editor.current?.scrollIntoView({ block: "nearest" });
                                    }}
                                >
                                    <Pencil aria-hidden="true" />
                                </button>
                                <button
                                    className="icon-button"
                                    type="button"
                                    aria-label={`Löschen: ${item.title}`}
                                    onClick={() => setRemoving(item)}
                                >
                                    <Trash2 aria-hidden="true" />
                                </button>
                            </li>
                        ))}
                    </ul>
                </section>
                <section className="broadcast-panel duel-form" ref={editor}>
                    <h2>{form.id ? "Gegenstand ändern" : "Neuer Gegenstand"}</h2>
                    <form
                        className="duel-form"
                        onSubmit={(event) => {
                            event.preventDefault();
                            void save();
                        }}
                    >
                        <div className="ham-photo">
                            <ItemPicture src={form.picture} alt="Vorschau" />
                            <label className="back-link ham-file">
                                Foto hochladen
                                <input
                                    type="file"
                                    accept="image/*"
                                    disabled={busy}
                                    onChange={(event) => {
                                        const file = event.target.files?.[0];
                                        if (file) void upload(file);
                                        event.target.value = "";
                                    }}
                                />
                            </label>
                        </div>
                        <label>
                            Bild-Link (statt Foto)
                            <input
                                maxLength={1000}
                                value={form.picture}
                                onChange={(event) => setForm({ ...form, picture: event.target.value.trim() })}
                            />
                        </label>
                        <label>
                            Name
                            <input
                                required
                                maxLength={120}
                                value={form.title}
                                onChange={(event) => setForm({ ...form, title: event.target.value })}
                            />
                        </label>
                        <label>
                            Beschreibung (sehen alle)
                            <textarea
                                rows={3}
                                maxLength={500}
                                value={form.description}
                                onChange={(event) => setForm({ ...form, description: event.target.value })}
                            />
                        </label>
                        <div className="duel-form-row">
                            <label>
                                Sterne: {form.stars.toLocaleString("de-DE")}
                                <input
                                    type="range"
                                    min={0}
                                    max={5}
                                    step={0.5}
                                    value={form.stars}
                                    onChange={(event) => setForm({ ...form, stars: Number(event.target.value) })}
                                />
                            </label>
                            <label>
                                Anzahl Bewertungen
                                <input
                                    inputMode="numeric"
                                    value={form.ratings}
                                    onChange={(event) => setForm({ ...form, ratings: event.target.value })}
                                />
                            </label>
                        </div>
                        <Stars stars={form.stars} ratings={Number(form.ratings.replace(/\D/g, ""))} long />
                        <label>
                            Wahrer Wert in € (geheim)
                            <input
                                required
                                inputMode="decimal"
                                value={form.value}
                                onChange={(event) => setForm({ ...form, value: event.target.value })}
                            />
                        </label>
                        <label>
                            Quelle zum Wert (erst bei der Abrechnung)
                            <input
                                maxLength={500}
                                value={form.source}
                                onChange={(event) => setForm({ ...form, source: event.target.value })}
                            />
                        </label>
                        <button className="broadcast-action" type="submit" disabled={busy}>
                            Speichern
                        </button>
                        {(form.id || form.title) && (
                            <button className="back-link" type="button" onClick={() => setForm(EMPTY)}>
                                Abbrechen
                            </button>
                        )}
                    </form>
                    <AmazonHelp />
                </section>
            </div>
            {removing && (
                <ConfirmDialog
                    title="Gegenstand löschen?"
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

function AmazonHelp() {
    const link = useRef<HTMLAnchorElement>(null);
    const [copied, setCopied] = useState(false);

    // React refuses "javascript:" addresses, so the bookmark gets its code after drawing.
    useEffect(() => {
        link.current?.setAttribute("href", bookmarklet(window.location.origin));
    }, []);

    return (
        <details className="ham-settings">
            <summary>Von Amazon übernehmen</summary>
            <p>
                Zieh diesen Knopf einmal in die Lesezeichenleiste. Dann eine Amazon-Produktseite öffnen und das
                Lesezeichen anklicken: Das Formular hier füllt sich von selbst.
            </p>
            <a
                ref={link}
                className="broadcast-action ham-bookmarklet"
                href="#amazon-hilfe"
                onClick={(event) => event.preventDefault()}
            >
                Zum Hammer
            </a>
            <button
                className="back-link"
                type="button"
                onClick={() => {
                    void navigator.clipboard.writeText(bookmarklet(window.location.origin)).then(() => setCopied(true));
                }}
            >
                {copied ? "Kopiert" : "Code kopieren"}
            </button>
            <p>
                <small>
                    Geht das Ziehen nicht, lege ein neues Lesezeichen an und füge den kopierten Code als Adresse ein.
                </small>
            </p>
        </details>
    );
}
