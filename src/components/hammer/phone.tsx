"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTicking, useTimeView } from "@/lib/realtime/use-time-view";
import { useRefetchAt } from "@/lib/realtime/use-refetch-at";
import type { PlayerAction, PlayerView } from "@/lib/hammer/game";
import { useStayAwake } from "@/lib/ui/use-stay-awake";
import { countdown } from "./countdown";
import { euro, ItemPicture, Stars } from "./parts";

export function HammerPhone({ gameId, seat }: { gameId: string; seat: { token: string; name: string } }) {
    useStayAwake(() => undefined);
    const url = `/api/hammer/play/${gameId}`;
    const { view, request, refetch, serverNow, connection } = useTimeView<PlayerView>({
        gameId,
        url,
        token: seat.token,
        initial: null,
        isPlayer: true,
    });
    const [message, setMessage] = useState("");
    useRefetchAt(view?.lot?.endsAt ?? null, refetch, serverNow);
    const now = useTicking(view?.lot?.endsAt != null, serverNow);

    const send = useCallback(
        async (action: PlayerAction) => {
            // A lost bid is sent again; the server counts it once.
            for (let attempt = 0; attempt < 3; attempt++) {
                try {
                    const answer = await request(url, { method: "POST", body: JSON.stringify(action) });
                    setMessage("");
                    return answer;
                } catch (error) {
                    setMessage((error as Error).message);
                    await new Promise((resolve) => setTimeout(resolve, 400 * 2 ** attempt));
                }
            }
        },
        [request, url],
    );

    // Somebody who came into the Lobby after the start sits down by themselves.
    const sat = useRef(false);
    useEffect(() => {
        if (!view || view.you || sat.current) return;
        sat.current = true;
        void send({ type: "join", name: seat.name });
    }, [view, send, seat.name]);

    const you = view?.you;
    if (!view || !you) return <main className="ham-phone">{message || "Verbinden …"}</main>;

    const { lot } = view;
    const running = lot?.status === "open" ? lot : null;
    const clock = running && countdown(running.endsAt, running.pausedLeft, now || view.serverNow, view.seconds);
    const sold = lot?.status === "sold" ? lot : null;
    const yours = sold && sold.leader === you.name;

    return (
        <main className="ham-phone" lang="de">
            <header>
                <strong>{you.name}</strong>
                <span>{euro(you.money)}</span>
            </header>

            {you.out ? (
                <p className="ham-wait" role="status">
                    Du schaust gerade zu.
                </p>
            ) : view.settling ? (
                <div className="ham-wait" role="status">
                    {view.place ? (
                        <>
                            <h1>Platz {view.place}!</h1>
                            <p className="ham-total">{euro(you.total ?? 0)}</p>
                        </>
                    ) : (
                        <p>Jetzt wird abgerechnet. Schau auf den Fernseher.</p>
                    )}
                </div>
            ) : running && clock ? (
                <Bidding key={running.number} view={view} lot={running} clock={clock} send={send} />
            ) : (
                <div className="ham-wait" role="status">
                    {sold ? (
                        <>
                            <ItemPicture src={sold.picture} />
                            <h1>{yours ? "Gehört dir!" : "Verkauft!"}</h1>
                            <p>
                                {yours
                                    ? `Für ${euro(sold.price)}. Du hast noch ${euro(you.money)}.`
                                    : `${sold.leader} zahlt ${euro(sold.price)}.`}
                            </p>
                        </>
                    ) : (
                        <p>
                            {lot?.status === "unsold"
                                ? "Niemand hat geboten. Gleich kommt der nächste Gegenstand."
                                : "Schau auf den Fernseher. Gleich kommt ein Gegenstand."}
                        </p>
                    )}
                </div>
            )}

            <section className="ham-goods" aria-label="Deine Stücke">
                <small>{view.settling ? "Deine Stücke" : "Deine Stücke (Wert noch geheim)"}</small>
                {you.goods.length === 0 && <p>Noch nichts ersteigert.</p>}
                <ul>
                    {you.goods.map((good) => (
                        <li key={good.number}>
                            <ItemPicture src={good.picture} />
                            <span>
                                {good.title}
                                <small>
                                    für {euro(good.price)}
                                    {good.value !== null && ` · ${euro(good.value)} wert`}
                                </small>
                            </span>
                        </li>
                    ))}
                </ul>
            </section>
            {(message || connection === "disconnected") && <p role="alert">{message || "Keine Verbindung."}</p>}
        </main>
    );
}

function Bidding(props: {
    view: PlayerView;
    lot: NonNullable<PlayerView["lot"]>;
    clock: ReturnType<typeof countdown>;
    send: (action: PlayerAction) => Promise<PlayerView | undefined>;
}) {
    const { view, lot, clock, send } = props;
    const you = view.you!;
    const [own, setOwn] = useState("");
    const [late, setLate] = useState<{ number: number; price: number } | null>(null);
    const bid = async (amount: number) => {
        navigator.vibrate?.(40);
        const answer = await send({ type: "bid", number: lot.number, amount });
        if (answer?.lot && !answer.you?.leading && answer.lot.price >= amount)
            setLate({ number: answer.lot.number, price: answer.lot.price });
    };
    const blocked = you.leading || lot.paused;
    const raises = [view.step, view.step * 5, view.step * 10];
    const outbid = you.bidding && !you.leading && lot.leader;

    return (
        <>
            <div className="ham-item">
                <ItemPicture src={lot.picture} />
                <div>
                    <strong>{lot.title}</strong>
                    <Stars stars={lot.stars} ratings={lot.ratings} />
                </div>
            </div>
            {lot.description && <p className="ham-description">{lot.description}</p>}
            <div className={`ham-bidbox${you.leading ? " leading" : outbid ? " outbid" : ""}`} role="status">
                <small>{lot.leader ? "Höchstgebot" : "Noch kein Gebot"}</small>
                <strong>{euro(lot.price)}</strong>
                <span>
                    {you.leading
                        ? "Du führst!"
                        : outbid
                          ? `Überboten von ${lot.leader}!`
                          : lot.leader
                            ? `von ${lot.leader}`
                            : "Sei der Erste."}
                </span>
            </div>
            <div className="ham-time" aria-hidden="true">
                <i style={{ width: `${clock.share * 100}%` }} />
            </div>
            <p className="ham-call">{lot.leader || lot.paused ? clock.call : ""}</p>
            {late?.number === lot.number && late.price === lot.price && !you.leading && (
                <p role="alert">Jemand war schneller.</p>
            )}
            <div className="ham-raises">
                {raises.map((raise) => {
                    const amount = lot.price + raise;
                    return (
                        <button
                            key={raise}
                            type="button"
                            disabled={blocked || amount > you.money || amount < view.minimum}
                            onClick={() => void bid(amount)}
                        >
                            {lot.leader ? `+${euro(raise)} → ${euro(amount)}` : `${euro(amount)} bieten`}
                        </button>
                    );
                })}
                <form
                    onSubmit={(event) => {
                        event.preventDefault();
                        const amount = Number(own);
                        if (Number.isInteger(amount) && amount > 0) void bid(amount);
                        setOwn("");
                    }}
                >
                    <input
                        type="number"
                        inputMode="numeric"
                        min={view.minimum}
                        max={you.money}
                        aria-label="Eigener Betrag in Euro"
                        placeholder="Eigener Betrag"
                        value={own}
                        onChange={(event) => setOwn(event.target.value)}
                    />
                    <button type="submit" disabled={blocked || !own}>
                        Bieten
                    </button>
                </form>
            </div>
            {you.leading && <p className="ham-hint">Du kannst dich nicht selbst überbieten.</p>}
            {!you.leading && view.minimum > you.money && <p className="ham-hint">Dafür reicht dein Geld nicht.</p>}
        </>
    );
}
