"use client";

import { useState } from "react";
import { useStoredText } from "./use-stored";

// A name field that starts with the name used last on this device.
export function usePlayerName(given = "") {
    const [saved, save] = useStoredText("quizmaster.name");
    const [typed, setTyped] = useState<string | null>(given || null);
    const name = typed ?? saved;
    return { name, type: setTyped, remember: () => save(name.trim()) };
}
