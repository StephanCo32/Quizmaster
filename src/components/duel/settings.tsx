"use client";

import { useState } from "react";
import { CHIP_COLORS, type DuelAction } from "@/lib/duel/game";

export function ChipIcon({ fill, ink, label }: { fill: string; ink: string; label: string | number }) {
    return <span className="duel-token" style={{ backgroundColor: fill, color: ink }}>{label}</span>;
}

export function ChipValues({ values, onChange }: { values: number[]; onChange: (values: number[]) => void }) {
    const [drafts, setDrafts] = useState(() => values.map(String));
    function set(index: number, text: string) {
        const next = drafts.map((draft, at) => (at === index ? text : draft));
        setDrafts(next);
        const numbers = next.map((draft) => Number(draft || 0));
        if (numbers.every((value) => Number.isInteger(value) && value >= 0 && value <= 1_000_000)) onChange(numbers);
    }
    return (
        <fieldset className="duel-fieldset">
            <legend>Chip-Werte (0 = Farbe nicht im Spiel)</legend>
            <div className="duel-chip-values">
                {CHIP_COLORS.map((chip, index) => (
                    <label key={chip.name}>
                        <ChipIcon fill={chip.fill} ink={chip.ink} label="" />{chip.name}
                        <input type="number" min={0} max={1000000} inputMode="numeric" aria-label={`Wert ${chip.name}`} value={drafts[index]} onChange={(event) => set(index, event.target.value)} />
                    </label>
                ))}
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
