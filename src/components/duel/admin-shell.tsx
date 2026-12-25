import Link from "next/link";

export function DuelAdminShell({ children, nav }: { children: React.ReactNode; nav?: React.ReactNode }) {
    return (
        <main className="broadcast-shell duel-admin" lang="de">
            <header className="broadcast-header">
                <Link className="broadcast-brand" href="/host/duell">
                    <span className="broadcast-mark">€</span>
                    <span>Duell um die Geld</span>
                </Link>
                <nav className="duel-nav">
                    {nav}
                    <Link className="back-link" href="/host/duell">
                        Spiele
                    </Link>
                    <Link className="back-link" href="/host/duell/fragen">
                        Fragen
                    </Link>
                    <Link className="back-link" href="/host/abend">
                        Abendwertung
                    </Link>
                    <Link className="back-link" href="/host/zeit">
                        Zeitauktion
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
