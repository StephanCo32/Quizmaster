"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { DUEL_COLORS, formatMoney, isOut, potGains, type DuelScreen } from "@/lib/duel/game";
import { useLobbySynchronization } from "@/lib/realtime/use-lobby-synchronization";
import { useCountdown } from "@/lib/ui/use-countdown";
import { useGameSounds } from "@/lib/ui/use-game-sounds";
import { Confetti } from "@/components/ui/confetti";
import { ScreenControls } from "@/components/ui/screen-controls";
import { useStayAwake } from "@/lib/ui/use-stay-awake";

// Long questions and many hints must never push the answer off the screen.
function useFitToStage(content: unknown) {
    const ref = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => {
        const inner = ref.current;
        const stage = inner?.parentElement;
        if (!inner || !stage) return;
        const fit = () => {
            let scale = 1;
            inner.style.zoom = "1";
            while (scale > 0.4 && inner.getBoundingClientRect().height > stage.clientHeight) {
                scale -= 0.04;
                inner.style.zoom = String(scale);
            }
        };
        fit();
        void document.fonts.ready.then(fit);
        window.addEventListener("resize", fit);
        return () => window.removeEventListener("resize", fit);
    }, [content]);
    return ref;
}

// The result is already decided; the wheel only turns until the pointer rests on it.
function Wheel({ segments, index }: { segments: string[]; index: number }) {
    const size = 360 / segments.length;
    const point = (angle: number) =>
        `${100 * Math.sin((angle * Math.PI) / 180)} ${-100 * Math.cos((angle * Math.PI) / 180)}`;
    // The last slice must not have the colour of the first one next to it.
    const color = (at: number) =>
        DUEL_COLORS[
            at === segments.length - 1 && at % DUEL_COLORS.length === 0 && at > 0 ? 1 : at % DUEL_COLORS.length
        ];
    return (
        <div className="duel-wheel" role="img" aria-label="Glücksrad">
            <div className="duel-wheel-disc">
                <svg
                    viewBox="-104 -104 208 208"
                    style={{ "--turn": `${360 * 6 - (index + 0.5) * size}deg` } as React.CSSProperties}
                >
                    {segments.map((name, at) => (
                        <g key={name}>
                            {segments.length === 1 ? (
                                <circle r={100} fill={color(at)} />
                            ) : (
                                <path
                                    d={`M0 0 L${point(at * size)} A100 100 0 ${size > 180 ? 1 : 0} 1 ${point((at + 1) * size)} Z`}
                                    fill={color(at)}
                                    stroke="#1b1330"
                                    strokeWidth={1.5}
                                />
                            )}
                            <text
                                transform={`rotate(${(at + 0.5) * size - 90})`}
                                x={58}
                                textAnchor="middle"
                                dominantBaseline="middle"
                                fontSize={segments.length > 10 ? 7 : 9}
                            >
                                {name.length > 15 ? `${name.slice(0, 14)}…` : name}
                            </text>
                        </g>
                    ))}
                    <circle r={14} fill="#1b1330" />
                </svg>
            </div>
            <p className="duel-wheel-result">{segments[index]}</p>
        </div>
    );
}

export function DuelScreenView({ gameId, initialScreen }: { gameId: string; initialScreen: DuelScreen }) {
    useStayAwake(() => undefined);
    const [screen, setScreen] = useState(initialScreen);

    async function refresh() {
        const response = await fetch(`/api/duel/screen/${gameId}`, { cache: "no-store" });
        if (!response.ok) throw new Error("duel_screen_unavailable");
        const next = (await response.json()) as DuelScreen;
        setScreen((current) => (next.revision >= current.revision ? next : current));
    }

    const connection = useLobbySynchronization({ gameSessionId: gameId, revision: screen.revision, refetch: refresh });

    // Catch up on anything that happened before the channel was open.
    useEffect(() => {
        if (connection !== "connected") return;
        let cancelled = false;
        void fetch(`/api/duel/screen/${gameId}`, { cache: "no-store" })
            .then((response) => (response.ok ? (response.json() as Promise<DuelScreen>) : null))
            .then((next) => {
                if (next && !cancelled) setScreen((current) => (next.revision >= current.revision ? next : current));
            })
            .catch(() => undefined);
        return () => {
            cancelled = true;
        };
    }, [connection, gameId]);

    const { question, players } = screen;
    // Kept until the next change on the table, so that a reload of the same state does not cut it off.
    const [seen, setSeen] = useState(screen);
    const [gains, setGains] = useState<{ revision: number; by: Record<string, number> }>({ revision: 0, by: {} });
    if (screen.revision !== seen.revision) {
        setSeen(screen);
        setGains({ revision: screen.revision, by: potGains(seen, screen) });
    }
    const secondsLeft = useCountdown(screen.timerEndsAt, null, () => undefined);
    const sound = useGameSounds(
        screen.timerEndsAt ? secondsLeft : null,
        screen.finished || Boolean(question && question.answer !== null),
        question?.hints.length ?? 0,
    );
    const ranking = [...players].sort((a, b) => b.money - a.money);
    const fitRef = useFitToStage(screen);
    const totals = players.map((player) => player.money + player.stake);
    const top = Math.max(...totals);
    // Nobody leads while everyone has the same.
    const leading = (player: (typeof players)[number]) =>
        player.money + player.stake === top && totals.some((total) => total !== top);

    // Half of the table each, like seats at a poker table.
    const half = Math.ceil(players.length / 2);
    const seats = (side: typeof players, position: "top" | "bottom") => (
        <ul className={`duel-players duel-players-${position}`}>
            {side.map((player) => (
                <li
                    key={player.id}
                    className={[
                        isOut(player) ? "duel-out" : "",
                        player.folded ? "duel-folded" : "",
                        leading(player) ? "duel-leader" : "",
                        screen.closestIds.includes(player.id) ? "duel-closest" : "",
                        gains.by[player.id] ? "duel-won" : "",
                    ].join(" ")}
                    style={{ borderTopColor: player.color }}
                >
                    <span className="duel-name">{player.name}</span>
                    <strong key={player.money} className="duel-money">
                        {formatMoney(player.money)}
                    </strong>
                    <span className="duel-stake">
                        {isOut(player) ? (
                            "Ausgeschieden"
                        ) : player.folded ? (
                            "Ausgestiegen"
                        ) : player.stake > 0 ? (
                            <>
                                <i className="duel-chip" aria-hidden="true" />{" "}
                                {player.money === 0 ? "All-in" : "Einsatz"} {formatMoney(player.stake)}
                            </>
                        ) : (
                            " "
                        )}
                    </span>
                    {player.guess && (
                        <span className="duel-player-guess">
                            {screen.closestIds.includes(player.id) ? "★ " : ""}
                            {player.guess}
                        </span>
                    )}
                    {gains.by[player.id] && (
                        <em key={gains.revision} className="duel-gain">
                            +{formatMoney(gains.by[player.id])}
                        </em>
                    )}
                </li>
            ))}
        </ul>
    );

    return (
        <main className="duel-screen">
            <header className="duel-screen-header">
                <strong>Duell um die Geld</strong>
                <span>{screen.roundNumber > 0 ? `Frage ${screen.roundNumber}` : screen.title}</span>
                <ScreenControls
                    sound={sound}
                    labels={{ soundOn: "Ton an", soundOff: "Ton aus", fullscreen: "Vollbild" }}
                />
                <span className={`duel-live${connection === "connected" ? "" : " duel-live-off"}`}>
                    {connection === "connected" ? "Live" : "Verbinde..."}
                </span>
            </header>
            <div className="duel-room">
                {seats(players.slice(0, half), "top")}
                <div className="duel-table">
                    <div className="duel-felt">
                        <section className="duel-stage">
                            <div className="duel-fit" ref={fitRef}>
                                {screen.finished ? (
                                    <div className="duel-finale">
                                        <Confetti />
                                        <p>Sieg für</p>
                                        <h1>
                                            {ranking
                                                .filter((player) => player.money === ranking[0].money)
                                                .map((player) => player.name)
                                                .join(" & ")}
                                        </h1>
                                        <ol>
                                            {ranking.map((player) => (
                                                <li
                                                    key={player.id}
                                                    style={{
                                                        borderLeftColor: player.color,
                                                        animationDelay: `${0.5 + ranking.indexOf(player) * 0.12}s`,
                                                    }}
                                                >
                                                    <span
                                                        data-place={
                                                            ranking.findIndex((other) => other.money === player.money) +
                                                            1
                                                        }
                                                    >
                                                        {player.name}
                                                    </span>
                                                    <strong>{formatMoney(player.money)}</strong>
                                                </li>
                                            ))}
                                        </ol>
                                    </div>
                                ) : screen.wheel ? (
                                    <Wheel
                                        key={screen.wheel.key}
                                        segments={screen.wheel.segments}
                                        index={screen.wheel.index}
                                    />
                                ) : question ? (
                                    <>
                                        {screen.category && <p className="duel-category">{screen.category}</p>}
                                        <h1
                                            key={question.prompt}
                                            className={
                                                question.prompt.length > 90
                                                    ? "duel-question duel-question-long"
                                                    : "duel-question"
                                            }
                                        >
                                            {question.prompt}
                                        </h1>
                                        {question.hints.length > 0 && (
                                            <ol className="duel-hints">
                                                {question.hints.map((hint, index) => (
                                                    <li key={index}>
                                                        <span>Hinweis {index + 1}</span>
                                                        {hint}
                                                    </li>
                                                ))}
                                            </ol>
                                        )}
                                    </>
                                ) : (
                                    <h1 className="duel-question duel-idle">
                                        {screen.category ??
                                            (screen.roundNumber === 0 ? screen.title : "Gleich geht's weiter")}
                                    </h1>
                                )}
                                <div className="duel-bottom">
                                    {screen.timerEndsAt && secondsLeft !== null && (
                                        <p
                                            key={secondsLeft <= 5 ? secondsLeft : "calm"}
                                            className={
                                                secondsLeft <= 5
                                                    ? "duel-countdown duel-countdown-low"
                                                    : "duel-countdown"
                                            }
                                            role="timer"
                                        >
                                            {secondsLeft > 0 ? secondsLeft : "Stifte weg!"}
                                        </p>
                                    )}
                                    {question && question.answer !== null && (
                                        <p className="duel-answer">
                                            {question.answer} <small>{question.unit}</small>
                                        </p>
                                    )}
                                    {screen.pot > 0 && (
                                        <p className="duel-pot">
                                            <i className="duel-chip" aria-hidden="true" />
                                            Im Topf <strong key={screen.pot}>{formatMoney(screen.pot)}</strong>
                                            <i className="duel-chip" aria-hidden="true" />
                                        </p>
                                    )}
                                </div>
                            </div>
                        </section>
                    </div>
                </div>
                {seats(players.slice(half), "bottom")}
            </div>
        </main>
    );
}
