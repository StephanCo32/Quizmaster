import Link from "next/link";

export function ZeitShell({ children, nav }: { children: React.ReactNode; nav?: React.ReactNode }) {
    return (
        <main className="broadcast-shell duel-admin zeit-admin" lang="de">
            <header className="broadcast-header">
                <Link className="broadcast-brand" href="/host/zeit">
                    <span className="broadcast-mark">⏱</span>
                    <span>Zeitauktion</span>
                </Link>
                <nav className="duel-nav">
                    {nav}
                    <Link className="back-link" href="/host/zeit">
                        Spiele
                    </Link>
                    <Link className="back-link" href="/host">
                        Quizmaster
                    </Link>
                </nav>
            </header>
            <div className="duel-admin-body">{children}</div>
        </main>
    );
}
