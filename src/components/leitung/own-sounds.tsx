"use client";

import { useEffect, useState } from "react";
import { DialogFrame } from "@/components/ui/dialog-frame";
import { ownSounds, saveOwnSounds, SOUND_SLOTS, type SoundSlot } from "./sound-store";

export function OwnSounds({ onClose }: { onClose: () => void }) {
    const [names, setNames] = useState<Partial<Record<SoundSlot, string[]>>>({});
    const [message, setMessage] = useState("");

    useEffect(() => {
        void Promise.all(
            SOUND_SLOTS.map(async ({ id }) => [id, (await ownSounds(id)).map((sound) => sound.name)] as const),
        )
            .then((entries) => setNames(Object.fromEntries(entries)))
            .catch(() => setMessage("Dieser Browser kann keine Töne speichern."));
    }, []);

    async function save(slot: SoundSlot, files: File[]) {
        try {
            await saveOwnSounds(
                slot,
                files.map((file) => ({ name: file.name, data: file })),
            );
            setNames((current) => ({ ...current, [slot]: files.map((file) => file.name) }));
            setMessage("");
        } catch {
            setMessage("Speichern fehlgeschlagen. Sind die Dateien sehr groß?");
        }
    }

    return (
        <DialogFrame title="Eigene Töne" onClose={onClose}>
            <p className="dialog-message">
                Wähle Audiodateien von diesem Gerät. Sie bleiben in diesem Browser. Bei mehreren Dateien wird zufällig
                eine gespielt, ohne eigene Datei klingt der eingebaute Ton.
            </p>
            <div className="hl-own-list">
                {SOUND_SLOTS.map(({ id, label }) => (
                    <div key={id}>
                        <label>
                            {label}{" "}
                            <input
                                type="file"
                                accept="audio/*"
                                multiple
                                onChange={(event) => void save(id, [...(event.target.files ?? [])])}
                            />
                        </label>
                        {Boolean(names[id]?.length) && (
                            <>
                                <small>{names[id]!.join(", ")}</small>
                                <button className="back-link" type="button" onClick={() => void save(id, [])}>
                                    Entfernen
                                </button>
                            </>
                        )}
                    </div>
                ))}
            </div>
            {message && <p role="alert">{message}</p>}
        </DialogFrame>
    );
}
