import Link from "next/link";

export function RangeleiShell({ children, nav }: { children: React.ReactNode; nav?: React.ReactNode }) {
    return (
        <main className="broadcast-shell duel-admin rank-admin" lang="de">
            <header className="broadcast-header">
                <Link className="broadcast-brand" href="/host/rangelei">
                    <span className="broadcast-mark">↕</span>
                    <span>Rangelei</span>
                </Link>
                <nav className="duel-nav">
                    {nav}
                    <Link className="back-link" href="/host/rangelei">
                        Listen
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
