"use client";

import { useState } from "react";
import type { Settings } from "@/lib/leitung/game";

export function SettingsForm({ settings, onSave }: { settings: Settings; onSave: (settings: Settings) => void }) {
    const [values, setValues] = useState(settings.values.join(", "));
    const [repeat, setRepeat] = useState(settings.repeat);
    return (
        <details className="hl-settings">
            <summary>Einstellungen</summary>
            <form
                className="duel-form"
                onSubmit={(event) => {
                    event.preventDefault();
                    const list = values
                        .split(/[^0-9]+/)
                        .filter(Boolean)
                        .map(Number);
                    onSave({ ...settings, values: list.slice(0, 8), repeat });
                }}
            >
                <label>
                    Geldwerte von oben nach unten (ab dem nächsten Thema)
                    <input required value={values} onChange={(event) => setValues(event.target.value)} />
                </label>
                <label className="duel-check">
                    <input type="checkbox" checked={repeat} onChange={(event) => setRepeat(event.target.checked)} />
                    Schon gespielte Themen dürfen wiederkommen
                </label>
                <button className="back-link" type="submit">
                    Speichern
                </button>
            </form>
        </details>
    );
}
