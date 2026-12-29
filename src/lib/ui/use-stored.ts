"use client";

import { useCallback, useSyncExternalStore } from "react";

// What this device remembers: the name, the record, the sound switches, the Wall Go colour.
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {
        listeners.delete(listener);
    };
};
const memory = new Map<string, number>();

function read(key: string, fallback: number) {
    try {
        const stored = localStorage.getItem(key);
        if (stored !== null && Number.isFinite(Number(stored))) return Number(stored);
    } catch {
        // Private windows may refuse storage.
    }
    return memory.get(key) ?? fallback;
}

export function useStored(key: string, fallback: number) {
    const value = useSyncExternalStore(
        subscribe,
        () => read(key, fallback),
        () => fallback,
    );
    const set = useCallback(
        (next: number) => {
            memory.set(key, next);
            try {
                localStorage.setItem(key, String(next));
            } catch {
                // Then it lasts until the page is closed.
            }
            for (const listener of listeners) listener();
        },
        [key],
    );
    return [value, set] as const;
}

// The same for a text, such as the name typed last.
export function useStoredText(key: string) {
    const value = useSyncExternalStore(
        subscribe,
        () => {
            try {
                return localStorage.getItem(key) ?? "";
            } catch {
                return "";
            }
        },
        () => "",
    );
    const set = useCallback(
        (next: string) => {
            try {
                localStorage.setItem(key, next);
            } catch {
                // Then it is typed again next time.
            }
            for (const listener of listeners) listener();
        },
        [key],
    );
    return [value, set] as const;
}
