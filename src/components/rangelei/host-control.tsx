"use client";

import { MonitorUp } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useTicking, useTimeView } from "@/lib/realtime/use-time-view";
import { useRefetchAt } from "@/lib/realtime/use-refetch-at";
import { formatValue, TIME_STEP, winners, type HostAction, type HostView, type Settings } from "@/lib/rangelei/game";
import type { RankListRow } from "@/lib/supabase/database.types";
import { useStayAwake } from "@/lib/ui/use-stay-awake";
import { clockText } from "./parts";
import { PlayersPanel } from "./players-panel";

type Act = (action: HostAction) => Promise<void>;
type Question = { title: string; message: string; label: string; action: HostAction };

export function RangeleiHostControl(props: { gameId: string; initial: HostView; lists: RankListRow[] }) {
    useStayAwake(() => undefined);
    const { gameId, initial, lists } = props;
    const url = `/api/rangelei/games/${gameId}`;
    const { view, request, refetch, serverNow } = useTimeView<HostView>({ gameId, url, initial });
    const game = view ?? initial;
    const { round, settings, players } = game;
    const [message, setMessage] = useState("");
    const [asking, setAsking] = useState<Question | null>(null);
    const [picking, setPicking] = useState(false);
    const endsAt = round?.turn.endsAt ?? null;
    useRefetchAt(endsAt, refetch, serverNow);
    const now = useTicking(endsAt !== null, serverNow);

    const act = useCallback<Act>(
        async (action) => {
            try {
                await request(url, { method: "POST", body: JSON.stringify(action) });
                setMessage("");
            } catch (error) {
                setMessage((error as Error).message);
            }
        },
        [request, url],
    );

    // A round that is over stays on the screens until the Host picks the next list.
    const choosing = !round || (round.over && picking);
    if (picking && round && !round.over) setPicking(false);

    return (
        <>
            <div className="duel-title-row">
                <h1>Rangelei</h1>
                <div className="duel-buttons">
                    {round && !round.over && (
                        <button
                            className="back-link"
                            type="button"
                            onClick={() =>
                                setAsking({
                                    title: "Runde abbrechen?",
                                    message: "Die Rangliste geht verloren.",
                                    label: "Abbrechen",
                                    action: { type: "finish" },
                                })
                            }
                        >
                            Runde abbrechen
                        </button>
                    )}
                    <a className="back-link" href={`/display/rangelei/${gameId}`} target="_blank" rel="noreferrer">
                        <MonitorUp aria-hidden="true" /> Anzeige öffnen
                    </a>
                </div>
            </div>
            {message && (
                <p className="status-notice status-error" role="alert">
                    {message}
                </p>
            )}
            <div className="rank-control">
                {choosing ? (
                    <ListPicker game={game} initial={lists} act={act} />
                ) : (
                    <Running
                        game={game}
                        left={round!.turn.pausedLeft ?? (endsAt === null ? null : endsAt - (now || game.serverNow))}
                        act={act}
                        nextList={() => setPicking(true)}
                    />
                )}
                <div className="rank-column">
                    <PlayersPanel players={players} act={act} />
                    <SettingsForm key={JSON.stringify(settings)} settings={settings} act={act} />
                </div>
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

// The next step stands at the top; below it everything the Host alone may see.
function Running(props: { game: HostView; left: number | null; act: Act; nextList: () => void }) {
    const { game, left, act, nextList } = props;
    const { settings, players } = game;
    const round = game.round!;
    const { turn, result, list } = round;
    const number = turn.number;
    const entry = (id: string) => list.entries.find((item) => item.id === id)!;
    const name = players.find((p) => p.id === turn.playerId)?.name ?? "?";
    const best = winners(players);

    const status = round.over
        ? best.length
            ? `Runde beendet: ${best.join(" & ")} ${best.length === 1 ? "gewinnt" : "teilen sich den Sieg"}`
            : "Runde beendet: niemand hat überlebt"
        : result
          ? result.right
              ? `Richtig: ${entry(result.entryId!).name}`
              : `${result.timeout ? "Zeit um" : "Falsch"}: ${name} verliert ein Leben`
          : turn.locked
            ? `${name} hat festgelegt`
            : turn.entryId
              ? `${name} überlegt: ${entry(turn.entryId).name}`
              : `${name} ist dran`;

    return (
        <section className="broadcast-panel duel-form">
            <div className="rank-bar">
                <strong role="status">
                    {status}
                    {left !== null && ` · ${clockText(left)}`}
                    {turn.pausedLeft !== null && " · Pause"}
                </strong>
                <span className="duel-buttons">
                    {turn.locked && !result && (
                        <>
                            <button
                                className="broadcast-action"
                                type="button"
                                onClick={() => void act({ type: "resolve", turn: number })}
                            >
                                Auflösen
                            </button>
                            <button
                                className="back-link"
                                type="button"
                                onClick={() => void act({ type: "unlock", turn: number })}
                            >
                                Doch zurücknehmen
                            </button>
                        </>
                    )}
                    {result && !round.over && (
                        <button
                            className="broadcast-action"
                            type="button"
                            onClick={() => void act({ type: "next", turn: number })}
                        >
                            Weiter
                        </button>
                    )}
                    {round.over && (
                        <button className="broadcast-action" type="button" onClick={nextList}>
                            Nächste Liste
                        </button>
                    )}
                    {result && (
                        <button
                            className="back-link"
                            type="button"
                            onClick={() => void act({ type: "undo", turn: number })}
                        >
                            Zug zurück
                        </button>
                    )}
                    {!turn.locked && !result && (
                        <>
                            {settings.seconds > 0 && (
                                <button
                                    className="back-link"
                                    type="button"
                                    onClick={() => void act({ type: "pause", paused: turn.pausedLeft === null })}
                                >
                                    {turn.pausedLeft === null ? "Pause" : "Zeit läuft weiter"}
                                </button>
                            )}
                            <button
                                className="back-link"
                                type="button"
                                onClick={() => void act({ type: "skip", turn: number })}
                            >
                                Überspringen
                            </button>
                        </>
                    )}
                </span>
            </div>

            <div className="rank-quick">
                <span>Bedenkzeit {settings.seconds ? clockText(settings.seconds * 1000) : "aus"}</span>
                <button
                    className="back-link"
                    type="button"
                    disabled={settings.seconds <= TIME_STEP}
                    onClick={() =>
                        void act({ type: "settings", settings: { ...settings, seconds: settings.seconds - TIME_STEP } })
                    }
                >
                    − {TIME_STEP} s
                </button>
                <button
                    className="back-link"
                    type="button"
                    disabled={settings.seconds > 600 - TIME_STEP}
                    onClick={() =>
                        void act({ type: "settings", settings: { ...settings, seconds: settings.seconds + TIME_STEP } })
                    }
                >
                    + {TIME_STEP} s
                </button>
                <button
                    className="back-link"
                    type="button"
                    aria-pressed={settings.reveal}
                    onClick={() => void act({ type: "settings", settings: { ...settings, reveal: !settings.reveal } })}
                >
                    Werte im Ranking: {settings.reveal ? "Aufgedeckt" : "Verdeckt"}
                </button>
            </div>

            {!turn.locked && !result && <PlaceFor key={number} round={round} name={name} act={act} />}

            <div className="rank-lists">
                <div>
                    <h2>Rangliste</h2>
                    <ol aria-label="Rangliste mit Werten">
                        {round.ranking.map((id) => (
                            <li key={id}>
                                <span>{entry(id).name}</span>
                                <strong>{formatValue(entry(id).value, list.unit)}</strong>
                            </li>
                        ))}
                    </ol>
                </div>
                <div>
                    <h2>
                        Auswahl <small>(+{round.reserve.length} in Reserve)</small>
                    </h2>
                    <ul aria-label="Auswahl mit Werten">
                        {round.offered.map((id) => (
                            <li key={id}>
                                <span>{entry(id).name}</span>
                                <strong>{formatValue(entry(id).value, list.unit)}</strong>
                            </li>
                        ))}
                    </ul>
                </div>
            </div>
            {list.source && <p className="rank-source">Quelle: {list.source}</p>}
        </section>
    );
}

// For a Player whose phone is away or who only says where it goes.
function PlaceFor({ round, name, act }: { round: NonNullable<HostView["round"]>; name: string; act: Act }) {
    const [entryId, setEntryId] = useState("");
    const [slot, setSlot] = useState("");
    const names = new Map(round.list.entries.map((entry) => [entry.id, entry.name]));
    return (
        <details className="rank-placefor">
            <summary>Für {name} setzen</summary>
            <form
                className="duel-form-row"
                onSubmit={(event) => {
                    event.preventDefault();
                    void act({ type: "lock", turn: round.turn.number, entryId, slot: Number(slot) });
                }}
            >
                <label>
                    Eintrag
                    <select required value={entryId} onChange={(event) => setEntryId(event.target.value)}>
                        <option value="">wählen …</option>
                        {round.offered.map((id) => (
                            <option key={id} value={id}>
                                {names.get(id)}
                            </option>
                        ))}
                    </select>
                </label>
                <label>
                    Stelle
                    <select required value={slot} onChange={(event) => setSlot(event.target.value)}>
                        <option value="">wählen …</option>
                        {round.ranking.map((id, index) => (
                            <option key={id} value={index}>
                                über {names.get(id)}
                            </option>
                        ))}
                        <option value={round.ranking.length}>ganz nach unten</option>
                    </select>
                </label>
                <button className="back-link" type="submit">
                    Festlegen
                </button>
            </form>
        </details>
    );
}

function ListPicker({ game, initial, act }: { game: HostView; initial: RankListRow[]; act: Act }) {
    // Read anew each time: a list played a moment ago is not offered again.
    const [lists, setLists] = useState(initial);
    useEffect(() => {
        void fetch("/api/rangelei/lists")
            .then(async (response) => response.ok && setLists((await response.json()).lists))
            .catch(() => undefined);
    }, []);
    // Lists played on an earlier evening stay away unless that is allowed.
    const offered = lists.filter((list) => game.settings.repeat || !list.played_at);
    return (
        <section className="broadcast-panel duel-form">
            <h2>Was wird sortiert?</h2>
            {offered.length === 0 && <p>Alle Listen waren schon dran. Lege neue an oder erlaube Wiederholungen.</p>}
            <ul className="rank-picker" aria-label="Listen">
                {offered.map((list) => (
                    <li key={list.id}>
                        <span>
                            <strong>{list.title}</strong>
                            <small>
                                {list.entries.length} Einträge{list.played_at && " · schon gespielt"}
                            </small>
                        </span>
                        <button
                            className="back-link"
                            type="button"
                            disabled={game.players.every((player) => player.out)}
                            aria-label={`Spielen: ${list.title}`}
                            onClick={() => void act({ type: "start", number: game.rounds + 1, listId: list.id })}
                        >
                            Spielen
                        </button>
                    </li>
                ))}
            </ul>
        </section>
    );
}

function SettingsForm({ settings, act }: { settings: Settings; act: Act }) {
    const [lives, setLives] = useState(String(settings.lives));
    const [seconds, setSeconds] = useState(String(settings.seconds));
    const [offered, setOffered] = useState(String(settings.offered));
    const [repeat, setRepeat] = useState(settings.repeat);
    return (
        <details className="broadcast-panel rank-settings">
            <summary>Einstellungen</summary>
            <form
                className="duel-form"
                onSubmit={(event) => {
                    event.preventDefault();
                    void act({
                        type: "settings",
                        settings: {
                            ...settings,
                            lives: Number(lives),
                            seconds: Number(seconds),
                            offered: Number(offered),
                            repeat,
                        },
                    });
                }}
            >
                <div className="duel-form-row">
                    <label>
                        Leben
                        <input
                            required
                            type="number"
                            min={1}
                            max={9}
                            value={lives}
                            onChange={(event) => setLives(event.target.value)}
                        />
                    </label>
                    <label>
                        Bedenkzeit in s (0 = aus)
                        <input
                            required
                            type="number"
                            min={0}
                            max={600}
                            value={seconds}
                            onChange={(event) => setSeconds(event.target.value)}
                        />
                    </label>
                    <label>
                        Auswahl gleichzeitig
                        <input
                            required
                            type="number"
                            min={4}
                            max={12}
                            value={offered}
                            onChange={(event) => setOffered(event.target.value)}
                        />
                    </label>
                </div>
                <label className="duel-check">
                    <input type="checkbox" checked={repeat} onChange={(event) => setRepeat(event.target.checked)} />
                    Schon gespielte Listen dürfen wieder drankommen
                </label>
                <p>
                    <small>Leben und Auswahl gelten ab der nächsten Runde.</small>
                </p>
                <button className="back-link" type="submit">
                    Einstellungen speichern
                </button>
            </form>
        </details>
    );
}
