"use client";

import { useEffect, useState } from "react";
import { useStored } from "./use-stored";

// A sound switch that stays as it was left. Browsers only allow sound after a tap, so a switch that was
// left on comes on with the first tap on the page.
export function useSoundSwitch(key: "quizmaster.effects" | "quizmaster.music", open: () => void) {
    const [wanted, setWanted] = useStored(key, 0);
    const [opened, setOpened] = useState(false);

    useEffect(() => {
        if (wanted !== 1 || opened) return;
        const start = () => {
            open();
            setOpened(true);
        };
        window.addEventListener("click", start);
        return () => window.removeEventListener("click", start);
    }, [wanted, opened]); // eslint-disable-line react-hooks/exhaustive-deps

    const enabled = wanted === 1 && opened;
    return {
        enabled,
        toggle: () => {
            if (!enabled) {
                open();
                setOpened(true);
            }
            setWanted(enabled ? 0 : 1);
        },
    };
}
