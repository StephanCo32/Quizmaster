"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { send } from "@/lib/ui/send";

// Back to the choice of games; the Players stay in the Lobby.
export function ChangeGame({ partyId, label }: { partyId: string; label: string }) {
    const router = useRouter();
    const [busy, setBusy] = useState(false);

    async function change() {
        setBusy(true);
        const response = await send(`/api/host/parties/${partyId}/game`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ kind: null }),
        });
        if (!response.ok) return setBusy(false);
        router.push(`/host/parties/${partyId}`);
        // Already on that page: read the choice again.
        router.refresh();
    }

    return (
        <button className="back-link change-game" type="button" disabled={busy} onClick={() => void change()}>
            {label}
        </button>
    );
}
