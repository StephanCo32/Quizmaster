"use client";

import { useState } from "react";
import { CHIP_COLORS, type DuelAction } from "@/lib/duel/game";

// The white chip needs its own edge colour; the usual white dashes would not show on it.
export function ChipIcon({
    fill,
    ink,
    edge,
    label,
}: {
    fill: string;
    ink: string;
    edge?: string;
    label: string | number;
}) {
    return (
        <span className="duel-token" style={{ backgroundColor: fill, color: ink, borderColor: edge }}>
            {label}
        </span>
    );
}

export function ChipValues({ values, onChange }: { values: number[]; onChange: (values: number[]) => void }) {
    const [drafts, setDrafts] = useState(() => values.map(String));
    function set(index: number, text: string) {
        const next = drafts.map((draft, at) => (at === index ? text : draft));
        // One colour stays, or there would be nothing to tap.
        if (next.every((draft) => draft === "0")) return;
        setDrafts(next);
        // An emptied field is being retyped: the chip must not drop out of the game meanwhile.
        if (next.includes("")) return;
        const numbers = next.map(Number);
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
                                <span>
                                    <input
                                        type="checkbox"
                                        aria-label={`${chip.name} benutzen`}
                                        checked={used}
                                        onChange={(event) =>
                                            set(index, event.target.checked ? String(chip.value) : "0")
                                        }
                                    />{" "}
                                    {chip.name}
                                </span>
                            </label>
                            <input
                                type="number"
                                min={1}
                                max={1000000}
                                inputMode="numeric"
                                aria-label={`Wert ${chip.name}`}
                                disabled={!used}
                                value={used ? drafts[index] : ""}
                                onChange={(event) => set(index, event.target.value)}
                                onBlur={() => {
                                    if (drafts[index] === "")
                                        setDrafts(
                                            drafts.map((draft, at) => (at === index ? String(values[index]) : draft)),
                                        );
                                }}
                            />
                        </div>
                    );
                })}
            </div>
        </fieldset>
    );
}

// No selection stored means that every category takes part.
export function CategoryChoice({
    names,
    selected,
    onChange,
}: {
    names: string[];
    selected: string[] | undefined;
    onChange: (selected: string[] | undefined) => void;
}) {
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
                {names.map((name) => (
                    <button
                        className="back-link duel-toggle"
                        type="button"
                        key={name}
                        aria-pressed={active.includes(name)}
                        onClick={() => toggle(name)}
                    >
                        {name}
                    </button>
                ))}
            </div>
        </fieldset>
    );
}

export function RepeatChoice({ repeat, onChange }: { repeat: boolean; onChange: (repeat: boolean) => void }) {
    return (
        <label className="duel-check">
            <input type="checkbox" checked={repeat} onChange={(event) => onChange(event.target.checked)} />
            Fragen aus früheren Spielen dürfen wieder drankommen
        </label>
    );
}

export function GameSettings({
    names,
    categories,
    chips,
    repeat,
    act,
}: {
    names: string[];
    categories: string[] | undefined;
    chips: number[];
    repeat: boolean;
    act: (action: DuelAction) => void;
}) {
    return (
        <details className="broadcast-panel duel-form">
            <summary>Kategorien, Chips und alte Fragen</summary>
            <RepeatChoice repeat={repeat} onChange={(next) => act({ type: "set-repeat", repeat: next })} />
            <CategoryChoice
                names={names}
                selected={categories}
                onChange={(next) => act({ type: "set-categories", categories: next ?? null })}
            />
            <ChipValues values={chips} onChange={(next) => act({ type: "set-chips", chips: next })} />
        </details>
    );
}
