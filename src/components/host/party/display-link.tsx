import { MonitorUp } from "lucide-react";

// Opens the shared screen in its own tab, and reuses that tab the next time.
export function DisplayLink({ partyId }: { partyId: string }) {
    return (
        <a
            className="back-link"
            href={`/api/display/open?party=${partyId}`}
            target="quizmaster-display"
            title="Öffnet den Fernseher-Bildschirm in einem neuen Tab. Ein anderes Gerät wird dabei getrennt."
        >
            <MonitorUp aria-hidden="true" /> Anzeige öffnen
        </a>
    );
}
