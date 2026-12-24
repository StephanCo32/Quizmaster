"use client";

import { useState } from "react";
import { CHIP_COLORS, type DuelAction } from "@/lib/duel/game";

// A chip with its own edge colour gets a dotted rim; a white rim would not show on white.
export function ChipIcon({ fill, ink, edge, label }: { fill: string; ink: string; edge?: string; label: string | number }) {
    return <span className="duel-token" style={{ backgroundColor: fill, color: ink, ...(edge && { borderColor: edge, borderStyle: "dotted" }) }}>{label}</span>;
}

export function ChipValues({ values, onChange }: { values: number[]; onChange: (values: number[]) => void }) {
    const [drafts, setDrafts] = useState(() => values.map(String));
    function set(index: number, text: string) {
        const next = drafts.map((draft, at) => (at === index ? text : draft));
        // One colour stays, or there would be nothing to tap.
        if (next.every((draft) => draft === "0")) return;
        setDrafts(next);
        const numbers = next.map((draft) => Number(draft || 0));
        if (numbers.every((value) => Number.isInteger(value) && value >= 0 && value <= 1_000_000)) onChange(numbers);
    }
    return (
        <fieldset className="duel-fieldset">
            <legend>Chips: welche sind im Spiel, und was sind sie wert?</legend>
            <div className="duel-chip-values">
                {CHIP_COLORS.map((chip, index) => {
                    const used = drafts[index] !== "0";
                    return (
                        <div key={chip.name} className={used ? undefined : "duel-chip-off"}>
                            <label>
                                <ChipIcon fill={chip.fill} ink={chip.ink} edge={chip.edge} label="" />
                                <span><input type="checkbox" aria-label={`${chip.name} benutzen`} checked={used} onChange={(event) => set(index, event.target.checked ? String(chip.value) : "0")} /> {chip.name}</span>
                            </label>
                            <input type="number" min={1} max={1000000} inputMode="numeric" aria-label={`Wert ${chip.name}`} disabled={!used} value={used ? drafts[index] : ""} onChange={(event) => set(index, event.target.value)} />
                        </div>
                    );
                })}
            </div>
        </fieldset>
    );
}

// No selection stored means that every category takes part.
export function CategoryChoice({ names, selected, onChange }: { names: string[]; selected: string[] | undefined; onChange: (selected: string[] | undefined) => void }) {
    if (names.length === 0) return null;
    const active = names.filter((name) => !selected || selected.includes(name));
    function toggle(name: string) {
        const next = active.includes(name) ? active.filter((other) => other !== name) : [...active, name];
        // The last one stays: a game without any category could not spin.
        if (next.length > 0) onChange(next.length === names.length ? undefined : next);
    }
    return (
        <fieldset className="duel-fieldset">
            <legend>Kategorien in diesem Spiel</legend>
            <div className="duel-buttons">
                {names.map((name) => <button className="back-link duel-toggle" type="button" key={name} aria-pressed={active.includes(name)} onClick={() => toggle(name)}>{name}</button>)}
            </div>
        </fieldset>
    );
}

export function GameSettings({ names, categories, chips, act }: { names: string[]; categories: string[] | undefined; chips: number[]; act: (action: DuelAction) => void }) {
    return (
        <details className="broadcast-panel duel-form">
            <summary>Kategorien und Chips</summary>
            <CategoryChoice names={names} selected={categories} onChange={(next) => act({ type: "set-categories", categories: next ?? null })} />
            <ChipValues values={chips} onChange={(next) => act({ type: "set-chips", chips: next })} />
        </details>
    );
}
