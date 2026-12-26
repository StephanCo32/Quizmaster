import Link from "next/link";

export function LeitungShell({ children, nav }: { children: React.ReactNode; nav?: React.ReactNode }) {
    return (
        <main className="broadcast-shell duel-admin leitung-admin" lang="de">
            <header className="broadcast-header">
                <Link className="broadcast-brand" href="/host/leitung">
                    <span className="broadcast-mark">☎</span>
                    <span>Heiße Leitung</span>
                </Link>
                <nav className="duel-nav">
                    {nav}
                    <Link className="back-link" href="/host/leitung">
                        Themen
                    </Link>
                    <Link className="back-link" href="/host">
                        Lobbys
                    </Link>
                </nav>
            </header>
            <div className="duel-admin-body">{children}</div>
        </main>
    );
}
