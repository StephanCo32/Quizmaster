import Link from "next/link";

export function HammerShell({ children, nav }: { children: React.ReactNode; nav?: React.ReactNode }) {
    return (
        <main className="broadcast-shell duel-admin ham-admin" lang="de">
            <header className="broadcast-header">
                <Link className="broadcast-brand" href="/host/hammer">
                    <span className="broadcast-mark">⚒</span>
                    <span>Unter dem Hammer</span>
                </Link>
                <nav className="duel-nav">
                    {nav}
                    <Link className="back-link" href="/host/hammer">
                        Gegenstände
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
