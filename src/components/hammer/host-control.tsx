"use client";

import { MonitorUp } from "lucide-react";
import { useCallback, useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useTicking, useTimeView } from "@/lib/realtime/use-time-view";
import { useRefetchAt } from "@/lib/realtime/use-refetch-at";
import { highBid, ranking, type HostAction, type HostView } from "@/lib/hammer/game";
import { useStayAwake } from "@/lib/ui/use-stay-awake";
import type { HammerItemRow } from "@/lib/supabase/database.types";
import { AccountsPanel } from "./accounts-panel";
import { euro, ItemPicture, Stars } from "./parts";

type Question = { title: string; message: string; label: string; action: HostAction };

export function HammerHostControl(props: { gameId: string; initial: HostView; items: HammerItemRow[] }) {
    useStayAwake(() => undefined);
    const { gameId, initial, items } = props;
    const url = `/api/hammer/games/${gameId}`;
    const { view, request, refetch, serverNow } = useTimeView<HostView>({ gameId, url, initial });
    const game = view ?? initial;
    const { lot, sold, settings, reveal, players } = game;
    const [message, setMessage] = useState("");
    const [asking, setAsking] = useState<Question | null>(null);
    const [showValues, setShowValues] = useState(false);
    useRefetchAt(lot?.endsAt ?? null, refetch, serverNow);
    const now = useTicking(lot?.endsAt != null, serverNow);

    const act = useCallback(
        async (action: HostAction) => {
            try {
                await request(url, { method: "POST", body: JSON.stringify(action) });
                setMessage("");
            } catch (error) {
                setMessage((error as Error).message);
            }
        },
        [request, url],
    );

    const nameOf = (id: string) => players.find((player) => player.id === id)?.name ?? "?";
    const open = lot?.status === "open" ? lot : null;
    const high = open && highBid(open);
    const last = sold.at(-1);
    // What can still come up: not sold tonight, and not on an earlier evening unless that is allowed.
    const soldIds = new Set(sold.map((sale) => sale.id));
    // The list was read with the page, so an item that was on the block since then stays in it.
    const [seen, setSeen] = useState<ReadonlySet<string>>(new Set());
    const unseen = [...soldIds, ...(open ? [open.id] : [])].filter((id) => !seen.has(id));
    if (unseen.length) setSeen(new Set([...seen, ...unseen]));
    const catalog = items.filter(
        (item) => !soldIds.has(item.id) && (settings.repeat || !item.played_at || seen.has(item.id)),
    );
    const left = open?.endsAt && now ? Math.max(0, Math.ceil((open.endsAt - now) / 1000)) : null;

    const status = !open
        ? lot?.status === "sold" && last
            ? `Verkauft an ${nameOf(last.playerId)} für ${euro(last.price)}`
            : lot?.status === "unsold"
              ? "Niemand hat geboten"
              : "Ruf einen Gegenstand auf."
        : high
          ? `${nameOf(high.playerId)} führt mit ${euro(high.amount)}`
          : "Läuft, noch kein Gebot";

    return (
        <>
            <div className="duel-title-row">
                <h1>Unter dem Hammer</h1>
                <div className="duel-buttons">
                    {reveal ? (
                        <button className="back-link" type="button" onClick={() => void act({ type: "resume" })}>
                            Weiter versteigern
                        </button>
                    ) : (
                        <button
                            className="back-link"
                            type="button"
                            disabled={game.lots === 0}
                            onClick={() =>
                                setAsking({
                                    title: "Zur Abrechnung?",
                                    message: "Jetzt wird aufgedeckt, was die Stücke wirklich wert sind.",
                                    label: "Abrechnen",
                                    action: { type: "reveal", shown: 0 },
                                })
                            }
                        >
                            Zur Abrechnung
                        </button>
                    )}
                    <a className="back-link" href={`/display/hammer/${gameId}`} target="_blank" rel="noreferrer">
                        <MonitorUp aria-hidden="true" /> Anzeige öffnen
                    </a>
                </div>
            </div>
            {message && (
                <p className="status-notice status-error" role="alert">
                    {message}
                </p>
            )}
            <div className="ham-control">
                {reveal ? (
                    <Settlement game={game} nameOf={nameOf} act={act} />
                ) : (
                    <section className="broadcast-panel duel-form">
                        <div className="ham-bar">
                            <strong role="status">
                                {status}
                                {left !== null && ` · ${left} s`}
                                {open && open.pausedLeft !== null && " · Pause"}
                            </strong>
                            {open && (
                                <span className="duel-buttons">
                                    <button
                                        className="broadcast-action"
                                        type="button"
                                        disabled={!high}
                                        onClick={() => void act({ type: "hammer", number: open.number })}
                                    >
                                        Zuschlag jetzt
                                    </button>
                                    <button
                                        className="back-link"
                                        type="button"
                                        onClick={() => void act({ type: "pause", paused: open.pausedLeft === null })}
                                    >
                                        {open.pausedLeft === null ? "Pause" : "Weiter"}
                                    </button>
                                    <button
                                        className="back-link"
                                        type="button"
                                        onClick={() => {
                                            const cancel = { type: "cancel", number: open.number } as const;
                                            if (!high) return void act(cancel);
                                            setAsking({
                                                title: "Aufruf abbrechen?",
                                                message: "Die Gebote verfallen, niemand bezahlt.",
                                                label: "Verwerfen",
                                                action: cancel,
                                            });
                                        }}
                                    >
                                        Abbrechen
                                    </button>
                                </span>
                            )}
                            {!open && last && (
                                <button
                                    className="back-link"
                                    type="button"
                                    onClick={() =>
                                        setAsking({
                                            title: "Zuschlag zurücknehmen?",
                                            message: `${nameOf(last.playerId)} bekommt ${euro(last.price)} zurück.`,
                                            label: "Zurücknehmen",
                                            action: { type: "undo", number: last.number },
                                        })
                                    }
                                >
                                    Letzten Zuschlag zurücknehmen
                                </button>
                            )}
                        </div>
                        {open && (
                            <p className="ham-bids">
                                {open.bids.length
                                    ? [...open.bids]
                                          .reverse()
                                          .slice(0, 6)
                                          .map((bid) => `${nameOf(bid.playerId)} ${euro(bid.amount)}`)
                                          .join(" · ")
                                    : "Der Countdown startet mit dem ersten Gebot."}
                            </p>
                        )}
                        <div className="ham-catalog-head">
                            <h2>Was kommt unter den Hammer?</h2>
                            <button className="back-link" type="button" onClick={() => setShowValues(!showValues)}>
                                {showValues ? "Werte verbergen" : "Werte anzeigen"}
                            </button>
                        </div>
                        {catalog.length === 0 && (
                            <p>Alle Gegenstände waren schon dran. Lege neue an oder erlaube Wiederholungen.</p>
                        )}
                        <ul className="ham-catalog" aria-label="Gegenstände">
                            {catalog.map((item) => {
                                const running = open?.id === item.id;
                                return (
                                    <li key={item.id} className={running ? "running" : undefined}>
                                        <ItemPicture src={item.picture} />
                                        <strong>{item.title}</strong>
                                        <Stars stars={Number(item.stars)} ratings={item.ratings} />
                                        <small>Wert: {showValues ? euro(item.value) : "••••"}</small>
                                        <button
                                            className="back-link"
                                            type="button"
                                            disabled={Boolean(open) || players.length === 0}
                                            aria-label={`Aufrufen: ${item.title}`}
                                            onClick={() =>
                                                void act({ type: "call", number: game.lots + 1, itemId: item.id })
                                            }
                                        >
                                            {running ? "Läuft" : "Aufrufen"}
                                        </button>
                                    </li>
                                );
                            })}
                        </ul>
                    </section>
                )}
                <AccountsPanel players={players} sold={sold} settings={settings} act={act} />
            </div>
            {asking && (
                <ConfirmDialog
                    title={asking.title}
                    message={asking.message}
                    confirmLabel={asking.label}
                    cancelLabel="Zurück"
                    onClose={() => setAsking(null)}
                    onConfirm={() => {
                        void act(asking.action);
                        setAsking(null);
                    }}
                />
            )}
        </>
    );
}

// Uncovering the goods one by one, at the Host's pace.
function Settlement({
    game,
    nameOf,
    act,
}: {
    game: HostView;
    nameOf: (id: string) => string;
    act: (action: HostAction) => Promise<void>;
}) {
    const { sold } = game;
    const shown = game.reveal!.shown;
    const done = shown >= sold.length;
    return (
        <section className="broadcast-panel duel-form">
            <h2>
                Abrechnung: {shown} von {sold.length} aufgedeckt
            </h2>
            {done ? (
                <ol className="ham-ranking">
                    {ranking(game).map((player) => (
                        <li key={player.id}>
                            <span>{player.name}</span>
                            <small>
                                {euro(player.money)} Geld + {euro(player.goods)} Stücke
                            </small>
                            <strong>{euro(player.total)}</strong>
                        </li>
                    ))}
                </ol>
            ) : (
                <div className="duel-buttons">
                    <button
                        className="broadcast-action"
                        type="button"
                        onClick={() => void act({ type: "reveal", shown: shown + 1 })}
                    >
                        Nächstes Stück aufdecken
                    </button>
                    <button
                        className="back-link"
                        type="button"
                        onClick={() => void act({ type: "reveal", shown: sold.length })}
                    >
                        Alle aufdecken
                    </button>
                </div>
            )}
            <ul className="ham-sales">
                {sold
                    .slice(0, shown)
                    .reverse()
                    .map((sale) => (
                        <li key={sale.number}>
                            <ItemPicture src={sale.picture} />
                            <span>
                                <strong>{sale.title}</strong>
                                <span>
                                    {nameOf(sale.playerId)}: {euro(sale.price)} bezahlt, {euro(sale.value)} wert
                                </span>
                                {sale.source && <small>Quelle: {sale.source}</small>}
                            </span>
                        </li>
                    ))}
            </ul>
        </section>
    );
}
