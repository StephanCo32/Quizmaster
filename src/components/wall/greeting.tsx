"use client";

/* eslint-disable @next/next/no-img-element -- the picture arrives as data from the server */
import { useEffect, useState } from "react";
import { send } from "@/lib/ui/send";
import { useStored } from "@/lib/ui/use-stored";
import type { Greeting as Data } from "@/lib/wall/greeting";

// Fixed spots at the sides, so that no heart covers the cat or the words.
const HEARTS = Array.from({ length: 22 }, (_, i) => ({
    left: `${i % 2 ? 90 + ((i * 5) % 7) : 1 + ((i * 3) % 7)}%`,
    top: `${(i * 29 + 5) % 95}%`,
    fontSize: 14 + ((i * 13) % 22),
    rotate: `${((i * 37) % 50) - 25}deg`,
    animationDelay: `${(i % 7) * -0.4}s`,
}));
const BURSTS = [
    { left: "13%", top: "8%", color: "#ffc95c" },
    { left: "87%", top: "10%", color: "#ff7590" },
];

// After each finished game, once. The count of closed greetings picks the next look and photograph.
// It is there from the start of a game, so that the photograph has arrived by the end of it.
export function GreetingAfterGame({ name, game, over }: { name: string; game: number; over: boolean }) {
    const [shown, setShown] = useStored("quizmaster.wall-greetings", 0);
    const [closed, setClosed] = useState<number | null>(null);
    if (closed === game) return null;
    return (
        <Greeting
            key={game}
            name={name}
            shown={shown}
            over={over}
            onClose={() => {
                setClosed(game);
                setShown(shown + 1);
            }}
        />
    );
}

// Shows nothing unless the database has a greeting for this name.
function Greeting(props: { name: string; shown: number; over: boolean; onClose: () => void }) {
    const { name, shown, over, onClose } = props;
    const [greeting, setGreeting] = useState<Data | null>(null);
    useEffect(() => {
        let gone = false;
        const now = new Date();
        const day = new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
        void send("/api/wall/greeting", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ name, shown, day }),
        }).then(async (response) => {
            if (response.status !== 200) return;
            const found = (await response.json()) as Data;
            if (!gone) setGreeting(found);
        });
        return () => {
            gone = true;
        };
    }, [name, shown]);

    if (!over || !greeting) return null;
    const { title, line, kicker, design, photo, special } = greeting;
    const picture = (
        <img
            src={photo.src}
            alt=""
            style={{ objectPosition: photo.position, objectFit: photo.whole ? "contain" : "cover" }}
        />
    );
    return (
        <div className={`greeting ${design}${special ? " special" : ""}`} role="dialog" aria-label={title}>
            <div className="greeting-hearts" aria-hidden="true">
                {HEARTS.map((style, i) => (
                    <i key={i} style={style}>
                        ♥
                    </i>
                ))}
            </div>
            {special && (
                <div className="greeting-works" aria-hidden="true">
                    {BURSTS.map((style) => (
                        <span key={style.left} style={style}>
                            {Array.from({ length: 14 }, (_, i) => (
                                <b key={i} style={{ rotate: `${i * (360 / 14)}deg` }}>
                                    <i>{i % 2 ? "♥" : "✦"}</i>
                                </b>
                            ))}
                        </span>
                    ))}
                </div>
            )}
            <div className="greeting-content">
                {design === "card" ? (
                    <figure>
                        {picture}
                        <figcaption>
                            <h2>{title}</h2>
                            {line && <p>{line}</p>}
                        </figcaption>
                    </figure>
                ) : (
                    <div className="greeting-full">
                        {picture}
                        <div>
                            <small>{kicker}</small>
                            <h2>{title}</h2>
                            {line && <p>{line}</p>}
                        </div>
                    </div>
                )}
                <button className="broadcast-action" type="button" onClick={onClose}>
                    Weiter
                </button>
            </div>
        </div>
    );
}
