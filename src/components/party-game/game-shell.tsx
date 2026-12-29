import Link from "next/link";
import { GAMES } from "@/lib/party-game/games";

const FRAMES = {
    zeit: { mark: "⏱", style: "zeit-admin", own: "Spiele", home: "Quizmaster" },
    leitung: { mark: "☎", style: "leitung-admin", own: "Themen", home: "Lobbys" },
    hammer: { mark: "⚒", style: "ham-admin", own: "Gegenstände", home: "Lobbys" },
    rangelei: { mark: "↕", style: "rank-admin", own: "Listen", home: "Lobbys" },
} as const;

// The frame of a game's Host pages.
export function GameShell(props: { kind: keyof typeof FRAMES; children: React.ReactNode; nav?: React.ReactNode }) {
    const { kind, children, nav } = props;
    const frame = FRAMES[kind];
    return (
        <main className={`broadcast-shell duel-admin ${frame.style}`} lang="de">
            <header className="broadcast-header">
                <Link className="broadcast-brand" href={`/host/${kind}`}>
                    <span className="broadcast-mark">{frame.mark}</span>
                    <span>{GAMES[kind].name}</span>
                </Link>
                <nav className="duel-nav">
                    {nav}
                    <Link className="back-link" href={`/host/${kind}`}>
                        {frame.own}
                    </Link>
                    <Link className="back-link" href="/host">
                        {frame.home}
                    </Link>
                </nav>
            </header>
            <div className="duel-admin-body">{children}</div>
        </main>
    );
}
