import Link from "next/link";

// A mistyped or old Party link ends up here; the way back is the code entry.
export default function NotFound() {
    return (
        <main className="broadcast-shell state-screen">
            <div className="state-block">
                <span className="broadcast-kicker">Nothing here</span>
                <h1>This link leads nowhere.</h1>
                <p>Check the Party code on the shared screen and enter it again.</p>
                <Link className="broadcast-action" href="/">
                    Enter a Party code
                </Link>
            </div>
        </main>
    );
}
