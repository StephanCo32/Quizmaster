"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import type { PictureCaptionTemplate } from "@/lib/supabase/database.types";
import { send } from "@/lib/ui/send";

type TemplateForm = { name: string; pictureUrl: string; officialCaption: string };

// Phone photos are far larger than a TV needs; this also turns them upright.
async function shrinkPicture(file: File) {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return new Promise<Blob>((resolve, reject) =>
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("encode_failed"))), "image/jpeg", 0.85),
    );
}

export function TemplateCatalog({ initialTemplates }: { initialTemplates: PictureCaptionTemplate[] }) {
    const [templates, setTemplates] = useState(initialTemplates);
    const [editing, setEditing] = useState<PictureCaptionTemplate | null>(null);
    const [creating, setCreating] = useState(false);
    const [form, setForm] = useState<TemplateForm>({ name: "", pictureUrl: "", officialCaption: "" });
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    function resetForm() {
        setEditing(null);
        setCreating(false);
        setForm({ name: "", pictureUrl: "", officialCaption: "" });
    }
    function editTemplate(template: PictureCaptionTemplate) {
        setCreating(false);
        setEditing(template);
        setForm({
            name: template.name,
            pictureUrl: template.picture_url,
            officialCaption: template.official_caption ?? "",
        });
        setError(null);
    }

    async function submit(event: React.FormEvent) {
        event.preventDefault();
        setBusy(true);
        setError(null);
        const response = await send(editing ? `/api/admin/templates/${editing.template_id}` : "/api/admin/templates", {
            method: editing ? "PUT" : "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
                ...form,
                commandId: crypto.randomUUID(),
                ...(editing ? { expectedRevision: editing.revision } : {}),
            }),
        });
        if (!response.ok) {
            setError(
                response.status === 409
                    ? "This template changed elsewhere. Reload and try again."
                    : response.status === 400
                      ? "An official caption is required."
                      : "Template could not be saved.",
            );
            setBusy(false);
            return;
        }
        const result = (await response.json()).template as PictureCaptionTemplate;
        setTemplates((current) =>
            editing
                ? current.map((item) => (item.template_id === result.template_id ? result : item))
                : [result, ...current],
        );
        if (editing) resetForm();
        else setForm({ name: "", pictureUrl: "", officialCaption: "" });
        setBusy(false);
    }

    async function upload(input: HTMLInputElement) {
        const file = input.files?.[0];
        if (!file) return;
        setBusy(true);
        setError(null);
        try {
            const body = new FormData();
            body.append("file", await shrinkPicture(file), "picture.jpg");
            const response = await send("/api/admin/pictures", { method: "POST", body });
            if (!response.ok) throw new Error("upload_failed");
            const { pictureUrl } = (await response.json()) as { pictureUrl: string };
            setForm((current) => ({
                ...current,
                pictureUrl,
                name: current.name || file.name.replace(/\.[^.]+$/, "").slice(0, 100),
            }));
            // Cleared so the field does not still name the photo of the last template.
            input.value = "";
        } catch {
            setError("The photo could not be uploaded. Try a JPEG or PNG.");
        }
        setBusy(false);
    }

    async function removeTemplate(template: PictureCaptionTemplate) {
        setBusy(true);
        setError(null);
        const response = await send(`/api/admin/templates/${template.template_id}`, {
            method: "DELETE",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ commandId: crypto.randomUUID(), expectedRevision: template.revision }),
        });
        if (!response.ok) {
            setError(
                response.status === 409
                    ? "This template changed elsewhere. Reload and try again."
                    : "Template could not be deleted.",
            );
            setBusy(false);
            return;
        }
        setTemplates((current) => current.filter((item) => item.template_id !== template.template_id));
        setBusy(false);
    }

    return (
        <main className="broadcast-shell">
            <header className="broadcast-header">
                <a className="broadcast-brand" href="/host">
                    <span className="broadcast-mark">Q</span>
                    <span>Quizmaster</span>
                </a>
                <a className="broadcast-action" href="/host">
                    Back to Parties
                </a>
            </header>
            <div className="dashboard-grid">
                <section className="dashboard-stage">
                    <p className="broadcast-kicker">Content desk</p>
                    <div className="dashboard-title-row">
                        <div>
                            <h1>Picture-caption rounds</h1>
                            <p>Maintain the image and official caption library for new games.</p>
                        </div>
                        <button
                            className="broadcast-action"
                            type="button"
                            onClick={() => {
                                resetForm();
                                setCreating(true);
                                setError(null);
                            }}
                        >
                            <Plus aria-hidden="true" /> New template
                        </button>
                    </div>
                    {error && (
                        <div className="status-notice status-error" role="alert">
                            {error}
                        </div>
                    )}
                    {templates.length === 0 ? (
                        <div className="empty-broadcast">
                            <span>00</span>
                            <h2>No templates yet</h2>
                            <p>Upload a photo or paste an image link, then add an official caption.</p>
                        </div>
                    ) : (
                        <div className="party-list">
                            {templates.map((template) => (
                                <div className="party-row" key={template.template_id}>
                                    <Image
                                        className="template-thumbnail"
                                        src={`/api/pictures/${template.template_id}`}
                                        alt={`Preview of ${template.name}`}
                                        width={88}
                                        height={64}
                                        unoptimized
                                    />
                                    <div>
                                        <strong>{template.name}</strong>
                                        <span>
                                            {template.official_caption ? (
                                                template.official_caption
                                            ) : (
                                                <span className="status-notice status-error">
                                                    Missing official caption
                                                </span>
                                            )}{" "}
                                            · Revision {template.revision}
                                        </span>
                                    </div>
                                    <button
                                        className="icon-button"
                                        type="button"
                                        title={`Edit ${template.name}`}
                                        aria-label={`Edit ${template.name}`}
                                        onClick={() => editTemplate(template)}
                                    >
                                        <Pencil aria-hidden="true" />
                                    </button>
                                    <button
                                        className="icon-button"
                                        type="button"
                                        title={`Delete ${template.name}`}
                                        aria-label={`Delete ${template.name}`}
                                        onClick={() => removeTemplate(template)}
                                        disabled={busy}
                                    >
                                        <Trash2 aria-hidden="true" />
                                    </button>
                                </div>
                            ))}
                        </div>
                    )}
                </section>
                {(editing || creating) && (
                    <aside className="dashboard-rail template-editor">
                        <span className="rail-label">{editing ? "Edit template" : "New template"}</span>
                        <form onSubmit={submit}>
                            <label>
                                Name
                                <input
                                    required
                                    minLength={1}
                                    maxLength={100}
                                    value={form.name}
                                    onChange={(event) => setForm({ ...form, name: event.target.value })}
                                />
                            </label>
                            <label>
                                Photo from this device
                                <input
                                    type="file"
                                    accept="image/*"
                                    disabled={busy}
                                    onChange={(event) => void upload(event.target)}
                                />
                            </label>
                            <label>
                                Picture URL
                                <input
                                    required
                                    type="url"
                                    pattern="https?://.*"
                                    value={form.pictureUrl}
                                    onChange={(event) => setForm({ ...form, pictureUrl: event.target.value })}
                                />
                            </label>
                            {/^https?:\/\//.test(form.pictureUrl) && (
                                <Image
                                    className="template-editor-preview"
                                    src={form.pictureUrl}
                                    alt="Template picture preview"
                                    width={296}
                                    height={148}
                                    unoptimized
                                />
                            )}
                            <label>
                                Official caption
                                <textarea
                                    required
                                    minLength={1}
                                    maxLength={280}
                                    value={form.officialCaption}
                                    onChange={(event) => setForm({ ...form, officialCaption: event.target.value })}
                                />
                            </label>
                            <button className="broadcast-action" disabled={busy} type="submit">
                                {busy ? "Saving..." : editing ? "Save changes" : "Create template"}
                            </button>
                        </form>
                    </aside>
                )}
            </div>
        </main>
    );
}
