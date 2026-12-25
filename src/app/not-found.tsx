import Link from "next/link";

// A mistyped or old Party link ends up here; the way back is the code entry.
export default function NotFound() {
    return (
        <main className="broadcast-shell state-screen">
            <div className="state-block">
                <span className="broadcast-kicker">Nichts da</span>
                <h1>Dieser Link führt ins Leere.</h1>
                <p>Schau nach dem Lobby-Code auf dem Fernseher und gib ihn noch einmal ein.</p>
                <Link className="broadcast-action" href="/">
                    Lobby-Code eingeben
                </Link>
            </div>
        </main>
    );
}
