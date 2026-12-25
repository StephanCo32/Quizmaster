"use client";

import { Check, Pencil, Radio, RefreshCw, WifiOff } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { isStaleRoster } from "@/lib/player/roster";
import { useCountdown } from "@/lib/ui/use-countdown";
import { useCancelledRound } from "@/lib/ui/use-cancelled-round";
import { canWriteLobby } from "@/lib/realtime/lobby-subscription";
import { useLobbySynchronization } from "@/lib/realtime/use-lobby-synchronization";
import type {
    ActivePictureCaptionRound,
    PartyMemberProjection,
    PictureCaptionCandidate,
    PlayerPartySnapshot,
} from "@/lib/supabase/database.types";
import { NO_CONNECTION, send } from "@/lib/ui/send";

export function PlayerLobby({
    partyCode,
    initialRoster,
    initialActiveRound,
    initialSubmission,
    initialCandidates,
}: {
    partyCode: string;
    initialRoster: PartyMemberProjection[];
    initialActiveRound: ActivePictureCaptionRound | null;
    initialSubmission: { caption: string } | null;
    initialCandidates: PictureCaptionCandidate[];
}) {
    const router = useRouter();
    const [roster, setRoster] = useState(initialRoster);
    const [activeRound, setActiveRound] = useState(initialActiveRound);
    const [caption, setCaption] = useState(initialSubmission?.caption ?? "");
    const [candidates, setCandidates] = useState(initialCandidates);
    const [removed, setRemoved] = useState(false);
    const [selectedCandidateId, setSelectedCandidateId] = useState<string | null>(null);
    const [nickname, setNickname] = useState(initialRoster[0]?.nickname ?? "");
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [savedCaption, setSavedCaption] = useState(initialSubmission?.caption ?? null);
    const syncedRoundIdRef = useRef(initialActiveRound?.round_id ?? null);
    const member = roster[0];
    const revision = member?.session_revision ?? 0;

    const connectionState = useLobbySynchronization({
        gameSessionId: member?.game_session_id ?? "unavailable",
        revision,
        isPlayer: true,
        refetch: refresh,
    });
    const canWrite = canWriteLobby(connectionState);

    const deadline = activeRound?.captioning_deadline ?? activeRound?.turn_deadline ?? null;
    const secondsRemaining = useCountdown(
        deadline,
        activeRound?.paused_remaining_seconds ?? activeRound?.turn_paused_remaining_seconds ?? null,
        () => void refresh().catch(() => undefined),
    );

    const cancelled = useCancelledRound(activeRound, roster[0]?.session_state === "live");
    const myTurn =
        activeRound?.phase === "voting" && Boolean(activeRound.is_my_turn) && !(candidates[0]?.has_voted ?? false);
    useEffect(() => {
        // Not every phone can; iPhones stay silent.
        if (myTurn) navigator.vibrate?.([200, 100, 200]);
    }, [myTurn]);

    // What was typed but never sent still counts when the time runs out. A caption that
    // was already sent is left alone: the change to it may be only half done.
    const lastChance =
        activeRound?.phase === "captioning" &&
        activeRound.paused_remaining_seconds === null &&
        secondsRemaining !== null &&
        secondsRemaining > 0 &&
        secondsRemaining <= 3;
    const sendDraft = useEffectEvent(() => {
        if (savedCaption === null && caption.trim()) void sendCaption();
    });
    useEffect(() => {
        if (lastChance) sendDraft();
    }, [lastChance]);

    async function command(body: Record<string, unknown>) {
        if (!member || !canWrite) return;
        setBusy(true);
        setError(null);
        const response = await send(`/api/play/${partyCode}`, {
            method: "PATCH",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
                ...body,
                memberId: member.member_id,
                expectedRevision: revision,
                commandId: crypto.randomUUID(),
            }),
        });
        if (!response.ok) {
            setError(
                response.status === 0
                    ? NO_CONNECTION
                    : response.status === 409
                      ? "The Lobby changed. Refresh and try again."
                      : "Your change could not be saved.",
            );
            setBusy(false);
            return;
        }
        const result = (await response.json()).member as PartyMemberProjection;
        setRoster((current) =>
            current.map((item) => (item.member_id === result.member_id ? { ...item, ...result } : item)),
        );
        setNickname(result.nickname);
        setBusy(false);
    }

    async function refresh() {
        const response = await fetch(`/api/play/${partyCode}`, {
            cache: "no-store",
        });
        if (response.status === 404) setRemoved(true);
        if (!response.ok) throw new Error("player_projection_unavailable");
        setRemoved(false);
        const projection = (await response.json()) as PlayerPartySnapshot;
        if (projection.canonicalCode !== partyCode) {
            router.replace(`/play/${projection.canonicalCode}`);
            return;
        }
        const nextRoster = projection.roster;
        setRoster((currentRoster) => (isStaleRoster(currentRoster, nextRoster) ? currentRoster : nextRoster));
        setActiveRound(projection.activeRound);
        if (projection.activeRound?.round_id !== syncedRoundIdRef.current) {
            syncedRoundIdRef.current = projection.activeRound?.round_id ?? null;
            setCaption(projection.submission?.caption ?? "");
            setSelectedCandidateId(null);
        }
        setSavedCaption(projection.submission?.caption ?? null);
        setCandidates(projection.candidates);
    }

    async function castBallot() {
        if (!canWrite || !selectedCandidateId) return;
        setBusy(true);
        setError(null);
        const response = await send(`/api/play/${partyCode}/ballot`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
                commandId: crypto.randomUUID(),
                expectedRevision: revision,
                candidateId: selectedCandidateId,
            }),
        });
        if (!response.ok) {
            const payload = (await response.json().catch(() => null)) as { error?: string } | null;
            setError(
                response.status === 0
                    ? NO_CONNECTION
                    : payload?.error === "not_your_turn"
                      ? "It is not your turn yet."
                      : payload?.error === "turn_expired"
                        ? "Your turn ran out. Waiting for the next turn."
                        : payload?.error === "ballot_already_cast"
                          ? "You already cast a ballot for this round."
                          : payload?.error === "voting_paused"
                            ? "Voting is paused."
                            : "Your ballot could not be saved.",
            );
            await refresh().catch(() => undefined);
        } else {
            setSelectedCandidateId(null);
            await refresh().catch(() => undefined);
        }
        setBusy(false);
    }

    function submitCaption(event: React.FormEvent) {
        event.preventDefault();
        void sendCaption();
    }

    async function sendCaption() {
        if (!activeRound || !canWrite) return;
        setBusy(true);
        setError(null);
        const response = await send(`/api/play/${partyCode}/caption`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ commandId: crypto.randomUUID(), roundId: activeRound.round_id, caption }),
        });
        if (!response.ok)
            setError(
                response.status === 0
                    ? NO_CONNECTION
                    : response.status === 400
                      ? "Use one to three non-empty lines within the caption limit."
                      : "Captioning changed. Refresh and try again.",
            );
        else await refresh().catch(() => undefined);
        setBusy(false);
    }

    if (!member)
        return (
            <main className="broadcast-shell state-screen">
                <section className="state-block">
                    <h1>Player not found</h1>
                    <p>Join this Party again to establish your Browser identity.</p>
                </section>
            </main>
        );
    if (removed)
        return (
            <main className="broadcast-shell state-screen">
                <section className="state-block" role="status">
                    <h1>You are out of this Party</h1>
                    <p>Ask the Host to let you back in. This screen comes back by itself.</p>
                    <button
                        className="broadcast-action"
                        type="button"
                        onClick={() => void refresh().catch(() => undefined)}
                    >
                        Try again
                    </button>
                </section>
            </main>
        );
    const inLobby = member.session_state === "lobby" && !activeRound;
    const paused =
        activeRound !== null &&
        (activeRound.paused_remaining_seconds !== null || activeRound.turn_paused_remaining_seconds !== null);
    const hasVoted = candidates[0]?.has_voted ?? false;
    // Points are booked with the last ballot; keep them secret until the Host has revealed everything.
    const secret = activeRound?.phase === "revealing";
    const ranking = inLobby || secret ? roster : [...roster].sort((a, b) => b.score - a.score);
    const heading =
        activeRound?.phase === "captioning"
            ? "Write a caption"
            : activeRound?.phase === "voting"
              ? activeRound.is_my_turn && !hasVoted
                  ? "Your turn!"
                  : hasVoted
                    ? "Vote is in"
                    : "Waiting for your turn"
              : activeRound
                ? "Look at the screen"
                : member.session_state === "finished"
                  ? "Game over"
                  : member.session_state === "live"
                    ? cancelled
                        ? "Round cancelled"
                        : "Next round soon"
                    : member.ready
                      ? "You are ready"
                      : "Ready up";

    return (
        <main className="broadcast-shell">
            <header className="broadcast-header">
                <span className="broadcast-brand">
                    <span className="broadcast-mark">Q</span>
                    <span>Quizmaster</span>
                </span>
                <span className="signal-chip">
                    <Radio size={16} /> {partyCode}
                </span>
            </header>
            <div className="dashboard-grid">
                <section className="dashboard-stage player-stage">
                    <div className="player-identity">
                        <span
                            className="player-color"
                            style={{ backgroundColor: member.color }}
                            aria-label="Your assigned Player color"
                        />
                        <strong>{member.nickname}</strong>
                        {!secret && (
                            <span key={member.score} className="player-score">
                                {member.score} {member.score === 1 ? "point" : "points"}
                            </span>
                        )}
                    </div>
                    <div className="player-headline">
                        <h1 key={heading}>{heading}</h1>
                        {secondsRemaining !== null && (
                            <p
                                key={secondsRemaining <= 5 && !paused ? secondsRemaining : "calm"}
                                className={
                                    secondsRemaining <= 5 && !paused
                                        ? "round-countdown round-countdown-low"
                                        : "round-countdown"
                                }
                            >
                                {paused ? "Paused · " : ""}
                                {secondsRemaining}s
                            </p>
                        )}
                    </div>
                    {connectionState !== "connected" && (
                        <div className="status-notice status-error" role="status">
                            <WifiOff aria-hidden="true" />{" "}
                            {connectionState === "reconnecting"
                                ? "Reconnecting..."
                                : connectionState === "connecting"
                                  ? "Connecting..."
                                  : "Disconnected. Reload if this stays."}
                        </div>
                    )}
                    {error && (
                        <div className="status-notice status-error" role="alert">
                            {error}
                        </div>
                    )}
                    {cancelled && (
                        <p className="status-notice" role="status">
                            Nobody sent a caption, so this round was skipped.
                        </p>
                    )}
                    {activeRound?.phase === "captioning" && (
                        <form className="broadcast-panel nickname-form caption-form" onSubmit={submitCaption}>
                            <label>
                                Caption
                                <textarea
                                    required
                                    maxLength={activeRound.caption_grapheme_limit}
                                    rows={3}
                                    value={caption}
                                    onChange={(event) => setCaption(event.target.value)}
                                />
                            </label>
                            <span className="caption-meta">
                                {caption.length} / {activeRound.caption_grapheme_limit}
                                {savedCaption !== null &&
                                    (savedCaption === caption.trim() ? " · Saved ✓" : " · Not saved yet")}
                            </span>
                            <button
                                className="broadcast-action"
                                type="submit"
                                disabled={
                                    busy ||
                                    !canWrite ||
                                    activeRound.captioning_deadline === null ||
                                    savedCaption === caption.trim()
                                }
                            >
                                {savedCaption !== null ? "Update caption" : "Submit caption"}
                            </button>
                        </form>
                    )}
                    {activeRound?.phase === "voting" && (
                        <section
                            className={`broadcast-panel turn-banner${activeRound.is_my_turn && !hasVoted ? " turn-banner-active" : ""}`}
                        >
                            <div className="vote-grid">
                                {candidates.map((candidate) => {
                                    return (
                                        <button
                                            className="roster-row roster-row-selectable vote-letter"
                                            type="button"
                                            key={candidate.candidate_id}
                                            disabled={
                                                busy || hasVoted || (activeRound.is_my_turn && (paused || !canWrite))
                                            }
                                            aria-pressed={selectedCandidateId === candidate.candidate_id}
                                            onClick={() => setSelectedCandidateId(candidate.candidate_id)}
                                        >
                                            <strong>{candidate.letter}</strong>
                                            {candidate.is_own && (
                                                <span style={{ color: candidate.own_color }}>yours</span>
                                            )}
                                        </button>
                                    );
                                })}
                            </div>
                            {activeRound.is_my_turn && !hasVoted && (
                                <button
                                    className="broadcast-action"
                                    type="button"
                                    disabled={busy || !canWrite || paused || !selectedCandidateId}
                                    onClick={() => void castBallot()}
                                >
                                    {selectedCandidateId
                                        ? `Submit answer ${candidates.find((candidate) => candidate.candidate_id === selectedCandidateId)?.letter ?? ""}`
                                        : "Choose a letter first"}
                                </button>
                            )}
                            {!activeRound.is_my_turn && !hasVoted && (
                                <p>
                                    {selectedCandidateId
                                        ? "Picked. Send it when your turn comes."
                                        : "You can already pick a letter while you wait."}
                                </p>
                            )}
                            {hasVoted && <p>Ballot submitted. Waiting for the result.</p>}
                        </section>
                    )}
                    {member.session_state === "finished" && (
                        <section className="broadcast-panel">
                            <p>Scores are settled. If the Host starts another round, this screen follows.</p>
                        </section>
                    )}
                    {inLobby && (
                        <>
                            <button
                                className="broadcast-action ready-toggle"
                                type="button"
                                disabled={busy || !canWrite}
                                onClick={() => command({ ready: !member.ready })}
                            >
                                <Check aria-hidden="true" /> {member.ready ? "Set not ready" : "I am ready"}
                            </button>
                            <form
                                className="broadcast-panel nickname-form"
                                onSubmit={(event) => {
                                    event.preventDefault();
                                    void command({ nickname });
                                }}
                            >
                                <label>
                                    Nickname
                                    <input
                                        required
                                        minLength={1}
                                        maxLength={30}
                                        value={nickname}
                                        onChange={(event) => setNickname(event.target.value)}
                                    />
                                </label>
                                <button
                                    className="icon-button"
                                    type="submit"
                                    disabled={busy || !canWrite}
                                    title="Change nickname"
                                    aria-label="Change nickname"
                                >
                                    <Pencil aria-hidden="true" />
                                </button>
                            </form>
                        </>
                    )}
                    <button
                        className="back-link refresh-button"
                        type="button"
                        onClick={() => void refresh().catch(() => setError("Could not refresh."))}
                    >
                        <RefreshCw size={18} /> Refresh
                    </button>
                </section>
                <aside className="dashboard-rail">
                    <span className="rail-label">{inLobby ? "Player roster" : "Scoreboard"}</span>
                    <div className="roster-list">
                        {ranking.map((item) => (
                            <div className="roster-row" key={item.member_id}>
                                <span
                                    className="roster-color"
                                    style={{ backgroundColor: item.color }}
                                    aria-hidden="true"
                                />
                                <div>
                                    <strong>{item.nickname}</strong>
                                    <span key={`${item.score}:${item.ready}`} className="player-score">
                                        {inLobby
                                            ? item.ready
                                                ? "Ready"
                                                : "Waiting"
                                            : secret
                                              ? "…"
                                              : `${item.score} ${item.score === 1 ? "point" : "points"}`}
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                </aside>
            </div>
        </main>
    );
}
