"use client";

import { OpenLobbyButton } from "@/components/host/open-lobby-button";
import {
    ArrowDown,
    ArrowLeft,
    ArrowUp,
    Copy,
    KeyRound,
    MonitorUp,
    Pause,
    Pencil,
    Play,
    Plus,
    Radio,
    SlidersHorizontal,
    Trash2,
    UserRoundPlus,
    UserRoundX,
    WifiOff,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DialogFrame } from "@/components/ui/dialog-frame";
import { JoinQr } from "@/components/ui/join-qr";
import type {
    HostPartySnapshot,
    HostPictureCaptionBallot,
    HostPictureCaptionCompletion,
    HostPictureCaptionRevealCandidate,
    HostPictureCaptionTemplate,
    PartyMemberProjection,
    PartyProjection,
    PictureCaptionRound,
    PictureCaptionSubmission,
} from "@/lib/supabase/database.types";
import { canWriteLobby } from "@/lib/realtime/lobby-subscription";
import { useCancelledRound } from "@/lib/ui/use-cancelled-round";
import { useLobbySynchronization } from "@/lib/realtime/use-lobby-synchronization";
import { send } from "@/lib/ui/send";
import { hostSituation, sendHostCommand, type HostView } from "@/lib/host/retry";

const CHANGED = "Something changed just now. Check the screen and press again.";

function pickRandom(items: string[], count: number) {
    return [...items].sort(() => Math.random() - 0.5).slice(0, count);
}

export function PartySetup({
    party: initialParty,
    roster: initialRoster,
    rounds: initialRounds,
    templates: initialTemplates,
    initialSubmissions,
    initialCompletion,
    initialBallots,
    initialRevealCandidates,
}: {
    party: PartyProjection;
    roster: PartyMemberProjection[];
    rounds: PictureCaptionRound[];
    templates: HostPictureCaptionTemplate[];
    initialSubmissions: PictureCaptionSubmission[];
    initialCompletion: HostPictureCaptionCompletion | null;
    initialBallots: HostPictureCaptionBallot[];
    initialRevealCandidates: HostPictureCaptionRevealCandidate[];
}) {
    const router = useRouter();
    const [party, setParty] = useState(initialParty);
    const [roster, setRoster] = useState(initialRoster);
    const [rounds, setRounds] = useState(initialRounds);
    const [templates, setTemplates] = useState(initialTemplates);
    const [submissions, setSubmissions] = useState(initialSubmissions);
    const [completion, setCompletion] = useState(initialCompletion);
    const [ballots, setBallots] = useState(initialBallots);
    const [busyMemberId, setBusyMemberId] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [confirmation, setConfirmation] = useState<{
        title: string;
        message: string;
        confirmLabel: string;
        onConfirm: () => void;
    } | null>(null);
    const [editingRound, setEditingRound] = useState<PictureCaptionRound | null>(null);
    const [revealCandidates, setRevealCandidates] = useState(initialRevealCandidates);

    async function fetchSnapshot() {
        const response = await fetch(`/api/host/parties/${party.party_id}/snapshot`, {
            cache: "no-store",
        });
        if (!response.ok) throw new Error("host_projection_unavailable");
        return (await response.json()) as HostPartySnapshot;
    }

    async function refresh() {
        const snapshot = await fetchSnapshot();
        setParty(snapshot.party);
        setRoster(snapshot.roster);
        setRounds(snapshot.rounds);
        setTemplates(snapshot.templates);
        setSubmissions(snapshot.submissions);
        setCompletion(snapshot.completion);
        setBallots(snapshot.ballots);
        setRevealCandidates(snapshot.revealCandidates);
    }

    const connectionState = useLobbySynchronization({
        gameSessionId: party.game_session_id,
        revision: party.revision,
        refetch: refresh,
    });
    const canWrite = canWriteLobby(connectionState);
    const joiningOpen = roster.find((member) => member.joining_open !== undefined)?.joining_open ?? false;
    const currentRoundIndex = rounds.findIndex((round) => round.state === "active");
    const nextRoundIndex = rounds.findIndex((round) => round.state === "pending");
    const joinedPlayerCount = roster.filter((member) => member.access_status === "joined").length;
    const selectedTemplateIds = new Set(rounds.flatMap((round) => (round.template_id ? [round.template_id] : [])));
    const availableTemplates = templates.filter((template) => !selectedTemplateIds.has(template.template_id));

    // Sends again if only the Players changed something since this screen was drawn.
    function post(
        path: string,
        body: Record<string, unknown>,
        options: { method?: string; revision?: number; stillApplies?: (view: HostView) => boolean } = {},
    ) {
        const seen = hostSituation({ party, rounds });
        return sendHostCommand(
            (expectedRevision) =>
                send(`/api/host/parties/${party.party_id}/${path}`, {
                    method: options.method ?? "POST",
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify({ commandId: crypto.randomUUID(), ...body, expectedRevision }),
                }),
            options.revision ?? party.revision,
            fetchSnapshot,
            options.stillApplies ?? ((view) => hostSituation(view) === seen),
        );
    }

    async function command(body: Record<string, unknown>) {
        setBusy(true);
        setError(null);
        const response = await post("lobby", body, { method: "PATCH" });
        if (!response.ok) {
            setError(response.status === 409 ? CHANGED : "The Host command could not be saved.");
            await refresh().catch(() => undefined);
            setBusy(false);
            return null;
        }
        const result = (await response.json()) as { partyCode?: string };
        await refresh().catch(() => undefined);
        setBusy(false);
        return result;
    }

    async function setMemberAccess(member: PartyMemberProjection) {
        const restoring = member.access_status === "removed";
        if (!restoring) {
            setConfirmation({
                title: "Remove Player",
                message: `Remove ${member.nickname} from this Party?`,
                confirmLabel: "Remove Player",
                onConfirm: async () => {
                    setBusyMemberId(member.member_id);
                    await command({ action: "set-member-access", memberId: member.member_id, accessStatus: "removed" });
                    setBusyMemberId(null);
                },
            });
            return;
        }
        setBusyMemberId(member.member_id);
        await command({
            action: "set-member-access",
            memberId: member.member_id,
            accessStatus: restoring ? "joined" : "removed",
        });
        setBusyMemberId(null);
    }

    // The tab opens within the click, so that no popup blocker stops it.
    async function openDisplay() {
        setError(null);
        const tab = window.open("", "quizmaster-display");
        if (!tab) {
            setError("The browser blocked the new tab. Allow pop-ups for this page.");
            return;
        }
        const response = await send("/api/display/session", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ partyId: party.party_id, commandId: crypto.randomUUID(), keepHost: true }),
        });
        if (!response.ok) {
            tab.close();
            setError("The display could not be opened.");
            return;
        }
        const { partyCode } = (await response.json()) as { partyCode: string };
        tab.location.href = `/display/${partyCode}`;
    }

    async function rotateCode() {
        setConfirmation({
            title: "Rotate Party code",
            message: "Rotate this Party code? New callers will need the new code.",
            confirmLabel: "Rotate code",
            onConfirm: () => void command({ action: "rotate-code" }),
        });
    }

    async function roundCommand(body: Record<string, unknown>, path = "rounds") {
        setBusy(true);
        setError(null);
        const response = await post(path, body);
        if (!response.ok) {
            const payload = (await response.json().catch(() => null)) as { error?: string } | null;
            setError(
                payload?.error === "official_caption_required"
                    ? "That template is missing an official caption. Add one from the content desk first."
                    : response.status === 409
                      ? CHANGED
                      : "The round command could not be saved.",
            );
        }
        await refresh().catch(() => undefined);
        setBusy(false);
    }

    // From Results straight into the next round: one click for the Host, two commands for the server.
    async function finishPhase() {
        const startNext =
            rounds.some((round) => round.phase === "results") && rounds.some((round) => round.state === "pending");
        setBusy(true);
        setError(null);
        const step = async (path: string, body: Record<string, unknown>, options?: Parameters<typeof post>[2]) => {
            const response = await post(path, body, options);
            if (!response.ok)
                throw new Error(response.status === 409 ? CHANGED : "The round command could not be saved.");
            return (await response.json()) as { sessionRevision?: number };
        };
        try {
            const continued = await step("results", { action: "continue" });
            // The screen still shows the Results here, so only an open slot for a round counts.
            if (startNext)
                await step(
                    "session/start-next",
                    {},
                    {
                        revision: continued.sessionRevision,
                        stillApplies: (view) => !view.rounds.some((round) => round.state === "active"),
                    },
                );
        } catch (failure) {
            setError((failure as Error).message);
        }
        await refresh().catch(() => undefined);
        setBusy(false);
    }

    // A quick start: three templates nobody has picked yet, in random order.
    async function addRandomRounds(templateIds: string[]) {
        setBusy(true);
        setError(null);
        let expectedRevision: number | undefined = party.revision;
        for (const templateId of pickRandom(templateIds, 3)) {
            // Players keep joining while rounds are added.
            const response: Response = await post(
                "rounds",
                { action: "add", templateId },
                {
                    revision: expectedRevision,
                    stillApplies: (view) => view.party.game_session_state === party.game_session_state,
                },
            );
            if (!response.ok) {
                setError(response.status === 409 ? CHANGED : "The round command could not be saved.");
                break;
            }
            expectedRevision = ((await response.json()) as { sessionRevision?: number }).sessionRevision;
        }
        await refresh().catch(() => undefined);
        setBusy(false);
    }

    function editRound(round: PictureCaptionRound) {
        setEditingRound(round);
    }

    function saveRoundEdit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!editingRound) return;
        const values = new FormData(event.currentTarget);
        setEditingRound(null);
        void roundCommand({
            action: "edit",
            roundId: editingRound.round_id,
            captioningSeconds: Number(values.get("captioningSeconds")),
            votingSeconds: Number(values.get("votingSeconds")),
            captionGraphemeLimit: Number(values.get("captionGraphemeLimit")),
        });
    }

    async function captionCommand(body: Record<string, unknown>) {
        await roundCommand(body, "captions");
    }
    async function lifecycleCommand(body: Record<string, unknown>) {
        setBusy(true);
        setError(null);
        const response = await post("lifecycle", body);
        if (!response.ok) setError(response.status === 409 ? CHANGED : "The lifecycle command could not be saved.");
        else if (body.action === "close") router.push("/host");
        if (!response.ok || body.action !== "close") await refresh().catch(() => undefined);
        setBusy(false);
    }

    const cancelled = useCancelledRound(
        rounds.find((round) => round.state === "active"),
        party.game_session_state === "live",
    );

    const sessionPanel = (
        <div className="broadcast-panel setup-panel session-panel">
            <div className="panel-heading">
                <SlidersHorizontal aria-hidden="true" />
                <div>
                    <span>Current Game session</span>
                    <h2>
                        {party.game_session_state === "live"
                            ? "Live"
                            : party.game_session_state === "lobby"
                              ? "Lobby"
                              : party.game_session_state === "finished"
                                ? "Finished"
                                : "Setup"}
                    </h2>
                </div>
            </div>
            <p>
                {party.game_session_state === "setup"
                    ? "This Party is ready for players to enter."
                    : party.game_session_state === "lobby"
                      ? "Players can now join this Lobby from their phones. For the shared screen, press Open display, or open /display on the TV."
                      : party.game_session_state === "live"
                        ? "The game is running."
                        : "The game is over."}
            </p>
            {party.game_session_state === "lobby" && joiningOpen && <JoinQr partyCode={party.party_code} />}
            <div className="session-actions">
                {party.game_session_state === "setup" && (
                    <OpenLobbyButton
                        partyId={party.party_id}
                        expectedRevision={party.revision}
                        disabled={!canWrite}
                        onOpened={refresh}
                    />
                )}
                {party.game_session_state === "lobby" && (
                    <button
                        className="broadcast-action"
                        type="button"
                        disabled={busy || !canWrite}
                        onClick={() => void command({ action: "set-joining", joiningOpen: !joiningOpen })}
                    >
                        {joiningOpen ? "Close joining" : "Open joining"}
                    </button>
                )}
                <button
                    className="back-link"
                    type="button"
                    disabled={!canWrite}
                    onClick={() => void openDisplay()}
                    title="Opens the shared screen in a new tab. A display on another device is disconnected."
                >
                    <MonitorUp aria-hidden="true" /> Open display
                </button>
                <button
                    className="back-link"
                    type="button"
                    disabled={busy || !canWrite}
                    onClick={() => void rotateCode()}
                >
                    <KeyRound aria-hidden="true" /> Rotate Party code
                </button>
            </div>
            {error && (
                <div className="status-notice status-error" role="alert">
                    {error}
                </div>
            )}
        </div>
    );

    return (
        <main className="broadcast-shell">
            {confirmation && (
                <ConfirmDialog
                    title={confirmation.title}
                    message={confirmation.message}
                    confirmLabel={confirmation.confirmLabel}
                    onClose={() => setConfirmation(null)}
                    onConfirm={() => {
                        const confirm = confirmation.onConfirm;
                        setConfirmation(null);
                        confirm();
                    }}
                />
            )}
            {editingRound && (
                <DialogFrame title={`Edit ${editingRound.name ?? "round"}`} onClose={() => setEditingRound(null)}>
                    <form className="round-edit-form" onSubmit={saveRoundEdit}>
                        <label>
                            Captioning seconds
                            <input
                                name="captioningSeconds"
                                type="number"
                                min="5"
                                max="600"
                                required
                                defaultValue={editingRound.captioning_seconds}
                            />
                        </label>
                        <label>
                            Voting seconds
                            <input
                                name="votingSeconds"
                                type="number"
                                min="5"
                                max="600"
                                required
                                defaultValue={editingRound.voting_seconds}
                            />
                        </label>
                        <label>
                            Caption limit
                            <input
                                name="captionGraphemeLimit"
                                type="number"
                                min="1"
                                max="75"
                                required
                                defaultValue={editingRound.caption_grapheme_limit}
                            />
                        </label>
                        <div className="dialog-actions">
                            <button className="back-link" type="button" onClick={() => setEditingRound(null)}>
                                Cancel
                            </button>
                            <button className="broadcast-action" type="submit">
                                Save changes
                            </button>
                        </div>
                    </form>
                </DialogFrame>
            )}
            <header className="broadcast-header">
                <Link className="broadcast-brand" href="/host">
                    <span className="broadcast-mark">Q</span>
                    <span>Quizmaster</span>
                </Link>
                <span className="signal-chip">
                    <Radio size={16} /> Host control
                </span>
            </header>
            <div className="dashboard-grid">
                <section className="dashboard-stage setup-stage">
                    <Link className="back-link" href="/host">
                        <ArrowLeft size={18} /> All Parties
                    </Link>
                    <p className="broadcast-kicker">Party control</p>
                    <div className="party-code-header">
                        <h1>{party.party_code}</h1>
                        {party.game_session_state !== "finished" && (
                            <button
                                className="back-link"
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                    setConfirmation({
                                        title: "Close Party",
                                        message: "Close this Party now? Any active round will end immediately.",
                                        confirmLabel: "Close Party",
                                        onConfirm: () => void lifecycleCommand({ action: "close" }),
                                    })
                                }
                            >
                                Close Party
                            </button>
                        )}
                    </div>
                    {connectionState !== "connected" && (
                        <div className="status-notice status-error" role="status">
                            <WifiOff aria-hidden="true" />{" "}
                            {connectionState === "reconnecting"
                                ? "Reconnecting and refreshing the committed Lobby..."
                                : connectionState === "connecting"
                                  ? "Connecting to the Lobby; Host writes are paused."
                                  : "Disconnected. Showing the last committed Lobby; Host writes are paused."}
                        </div>
                    )}
                    {/* While the game runs, the next step is what the Host needs: it goes first. */}
                    {party.game_session_state !== "live" && sessionPanel}
                    {party.game_session_state !== "setup" && (
                        <div className="broadcast-panel setup-panel live-panel">
                            <span className="rail-label">Next step</span>
                            {cancelled && (
                                <p className="status-notice" role="status">
                                    Nobody sent a caption, so the round was cancelled.
                                </p>
                            )}
                            {party.game_session_state === "lobby" &&
                                roster.some((member) => member.access_status === "joined" && !member.ready) && (
                                    <p className="missing-captions">
                                        Not ready yet:{" "}
                                        {roster
                                            .filter((member) => member.access_status === "joined" && !member.ready)
                                            .map((member) => member.nickname)
                                            .join(", ")}
                                    </p>
                                )}
                            {party.game_session_state === "lobby" &&
                                (joinedPlayerCount === 0 || !rounds.some((round) => round.state === "pending")) && (
                                    <p>
                                        {joinedPlayerCount === 0
                                            ? "Waiting for Players to join."
                                            : "Add a round from the template catalog below."}
                                    </p>
                                )}
                            {party.game_session_state === "lobby" && (
                                <button
                                    className="broadcast-action"
                                    type="button"
                                    disabled={
                                        busy ||
                                        !canWrite ||
                                        joinedPlayerCount === 0 ||
                                        roster.some((member) => member.access_status === "joined" && !member.ready) ||
                                        !rounds.some((round) => round.state === "pending")
                                    }
                                    onClick={() => void roundCommand({}, "session/start")}
                                >
                                    Start captioning
                                </button>
                            )}
                            {party.game_session_state === "live" &&
                                rounds.some(
                                    (round) =>
                                        round.state === "active" &&
                                        (round.phase === "captioning" || round.phase === "voting"),
                                ) && (
                                    <button
                                        className="broadcast-action"
                                        type="button"
                                        disabled={busy || !canWrite}
                                        onClick={() =>
                                            void roundCommand(
                                                {
                                                    paused:
                                                        rounds.find((round) => round.state === "active")
                                                            ?.captioning_deadline !== null ||
                                                        rounds.find((round) => round.state === "active")
                                                            ?.turn_deadline !== null,
                                                },
                                                "session/pause",
                                            )
                                        }
                                    >
                                        {rounds.find((round) => round.state === "active")?.captioning_deadline ||
                                        rounds.find((round) => round.state === "active")?.turn_deadline ? (
                                            <Pause aria-hidden="true" />
                                        ) : (
                                            <Play aria-hidden="true" />
                                        )}{" "}
                                        {rounds.find((round) => round.state === "active")?.captioning_deadline ||
                                        rounds.find((round) => round.state === "active")?.turn_deadline
                                            ? "Pause timer"
                                            : "Resume timer"}
                                    </button>
                                )}
                            {party.game_session_state === "live" &&
                                rounds.some((round) => round.phase === "captioning") && (
                                    <>
                                        <p>
                                            {completion?.submission_count ?? 0} of {completion?.eligible_count ?? 0}{" "}
                                            captions submitted
                                        </p>
                                        {(completion?.missing_nicknames?.length ?? 0) > 0 && (
                                            <p className="missing-captions">
                                                Waiting on: {completion!.missing_nicknames!.join(", ")}
                                            </p>
                                        )}
                                        <div className="roster-list">
                                            {submissions.map((submission) => (
                                                <div className="roster-row" key={submission.submission_id}>
                                                    <div>
                                                        <strong>{submission.nickname}</strong>
                                                        <span>{submission.caption}</span>
                                                    </div>
                                                    <button
                                                        className="icon-button"
                                                        type="button"
                                                        title={`Remove ${submission.nickname}'s caption`}
                                                        disabled={busy || !canWrite}
                                                        onClick={() =>
                                                            void captionCommand({
                                                                action: "remove",
                                                                submissionId: submission.submission_id,
                                                            })
                                                        }
                                                    >
                                                        <Trash2 aria-hidden="true" />
                                                    </button>
                                                </div>
                                            ))}
                                        </div>
                                        <button
                                            className="broadcast-action"
                                            type="button"
                                            disabled={busy || !canWrite}
                                            onClick={() =>
                                                setConfirmation({
                                                    title: "Close Captioning",
                                                    message:
                                                        submissions.length === 0
                                                            ? "Nobody has sent a caption yet. Closing now cancels this round."
                                                            : "Close Captioning even if responses are missing?",
                                                    confirmLabel: "Close Captioning",
                                                    onConfirm: () =>
                                                        void captionCommand({ action: "close", confirmMissing: true }),
                                                })
                                            }
                                        >
                                            Close Captioning
                                        </button>
                                    </>
                                )}
                            {party.game_session_state === "live" &&
                                rounds.some((round) => round.phase === "voting") && (
                                    <>
                                        <p>
                                            {rounds.find((round) => round.phase === "voting")?.current_turn_nickname
                                                ? `${rounds.find((round) => round.phase === "voting")?.current_turn_nickname}'s turn`
                                                : "Voting"}
                                        </p>
                                        <div className="roster-list">
                                            {ballots.map((ballot) => (
                                                <div
                                                    className="roster-row"
                                                    key={`${ballot.candidate_id}-${ballot.voter_nickname ?? "pending"}`}
                                                >
                                                    <div>
                                                        <strong>{ballot.caption}</strong>
                                                        <span>{ballot.voter_nickname ?? "No ballot yet"}</span>
                                                    </div>
                                                    <b>{ballot.points}</b>
                                                </div>
                                            ))}
                                        </div>
                                        <button
                                            className="broadcast-action"
                                            type="button"
                                            disabled={busy || !canWrite}
                                            onClick={() => void roundCommand({}, "ballots")}
                                        >
                                            Force-skip turn
                                        </button>
                                    </>
                                )}
                            {party.game_session_state === "live" &&
                                rounds.some((round) => round.phase === "revealing" || round.phase === "results") && (
                                    <>
                                        <div className="roster-list reveal-grid">
                                            {revealCandidates.map((candidate) => (
                                                <button
                                                    className="reveal-card"
                                                    type="button"
                                                    key={candidate.candidate_id}
                                                    disabled={busy || !canWrite || candidate.revealed}
                                                    onClick={() =>
                                                        void roundCommand(
                                                            { action: "reveal", candidateId: candidate.candidate_id },
                                                            "results",
                                                        )
                                                    }
                                                    style={
                                                        candidate.author_colors?.[0]
                                                            ? { borderColor: candidate.author_colors[0] }
                                                            : undefined
                                                    }
                                                >
                                                    <span className="reveal-card-letter">{candidate.letter}</span>
                                                    <span className="reveal-card-caption">
                                                        <p>{candidate.caption}</p>
                                                        <span className="reveal-card-status">
                                                            {candidate.revealed
                                                                ? "Shown to the room"
                                                                : "Tap to show the room"}
                                                        </span>
                                                    </span>
                                                    {(candidate.voter_nicknames?.length ?? 0) > 0 && (
                                                        <div className="reveal-card-voters">
                                                            {candidate.voter_nicknames!.map((voterNickname, index) => (
                                                                <span
                                                                    className="roster-color"
                                                                    key={`${candidate.candidate_id}-${voterNickname}`}
                                                                    style={{
                                                                        backgroundColor:
                                                                            candidate.voter_colors?.[index] ??
                                                                            undefined,
                                                                    }}
                                                                    title={voterNickname}
                                                                />
                                                            ))}
                                                        </div>
                                                    )}
                                                    <strong className="reveal-card-author">
                                                        {candidate.is_official
                                                            ? (candidate.author_nicknames?.length ?? 0) > 0
                                                                ? `Official · ${candidate.author_nicknames!.join(", ")}`
                                                                : "Official"
                                                            : candidate.author_nicknames?.join(", ")}
                                                    </strong>
                                                </button>
                                            ))}
                                        </div>
                                        <button
                                            className="broadcast-action"
                                            type="button"
                                            disabled={
                                                busy ||
                                                !canWrite ||
                                                revealCandidates.length === 0 ||
                                                revealCandidates.some((candidate) => !candidate.revealed)
                                            }
                                            onClick={() => void finishPhase()}
                                        >
                                            {rounds.some((round) => round.phase === "revealing")
                                                ? "Show results"
                                                : rounds.some((round) => round.state === "pending")
                                                  ? "Next round"
                                                  : "Close round"}
                                        </button>
                                    </>
                                )}
                            {party.game_session_state === "live" &&
                                !rounds.some((round) => round.state === "active") && (
                                    <div className="round-lifecycle-actions">
                                        {rounds.some((round) => round.awaiting_reveal) && (
                                            <button
                                                className="broadcast-action"
                                                type="button"
                                                disabled={busy || !canWrite}
                                                onClick={() => void roundCommand({ action: "start-reveal" }, "results")}
                                            >
                                                Start Reveal
                                            </button>
                                        )}
                                        {!rounds.some((round) => round.awaiting_reveal) &&
                                            rounds.some((round) => round.state === "pending") && (
                                                <button
                                                    className="broadcast-action"
                                                    type="button"
                                                    disabled={busy || !canWrite}
                                                    onClick={() => void roundCommand({}, "session/start-next")}
                                                >
                                                    Start next round
                                                </button>
                                            )}
                                        <button
                                            className="broadcast-action"
                                            type="button"
                                            disabled={busy || !canWrite}
                                            onClick={() => void lifecycleCommand({ action: "finish" })}
                                        >
                                            Finish Game session
                                        </button>
                                    </div>
                                )}
                            {party.game_session_state === "finished" && (
                                <>
                                    <p>Finished. Scores can be corrected before the next Game session.</p>
                                    <div className="roster-list">
                                        {roster
                                            .filter((member) => member.access_status === "joined")
                                            .map((member) => (
                                                <div className="roster-row" key={`score-${member.member_id}`}>
                                                    <strong>{member.nickname}</strong>
                                                    <span>{member.score} points</span>
                                                    <button
                                                        className="icon-button"
                                                        type="button"
                                                        title={`Subtract one point from ${member.nickname}`}
                                                        disabled={busy || !canWrite}
                                                        onClick={() =>
                                                            void lifecycleCommand({
                                                                action: "adjust",
                                                                memberId: member.member_id,
                                                                delta: -1,
                                                            })
                                                        }
                                                    >
                                                        -
                                                    </button>
                                                    <button
                                                        className="icon-button"
                                                        type="button"
                                                        title={`Add one point to ${member.nickname}`}
                                                        disabled={busy || !canWrite}
                                                        onClick={() =>
                                                            void lifecycleCommand({
                                                                action: "adjust",
                                                                memberId: member.member_id,
                                                                delta: 1,
                                                            })
                                                        }
                                                    >
                                                        +
                                                    </button>
                                                </div>
                                            ))}
                                    </div>
                                    <button
                                        className="broadcast-action"
                                        type="button"
                                        disabled={busy || !canWrite}
                                        onClick={() => void lifecycleCommand({ action: "successor" })}
                                    >
                                        Start next Game session
                                    </button>
                                </>
                            )}
                        </div>
                    )}
                    {party.game_session_state === "live" && sessionPanel}
                    <div className="broadcast-panel setup-panel">
                        <div className="panel-heading">
                            <SlidersHorizontal aria-hidden="true" />
                            <div>
                                <span>Picture-caption rounds</span>
                                <h2>{rounds.filter((round) => round.state === "pending").length} Pending</h2>
                            </div>
                        </div>
                        <div className="round-template-workspace">
                            <section>
                                <div className="round-pane-heading">
                                    <span>Selected rounds</span>
                                    <strong>{rounds.length}</strong>
                                </div>
                                <div className="round-selection-list">
                                    {rounds.length === 0 ? (
                                        <p className="round-pane-empty">Choose templates from the catalog.</p>
                                    ) : (
                                        rounds.map((round, index) => (
                                            <article className="round-selection-item" key={round.round_id}>
                                                {round.template_id && (
                                                    <Image
                                                        className="template-thumbnail"
                                                        src={`/api/pictures/${round.template_id}`}
                                                        alt=""
                                                        width={88}
                                                        height={64}
                                                        unoptimized
                                                    />
                                                )}
                                                <div>
                                                    <div className="round-name">
                                                        <strong>{round.name ?? "Started round"}</strong>
                                                        {index === currentRoundIndex && (
                                                            <span className="round-state-badge round-state-current">
                                                                Current
                                                            </span>
                                                        )}
                                                        {index === nextRoundIndex && (
                                                            <span className="round-state-badge">Next</span>
                                                        )}
                                                    </div>
                                                    <span>
                                                        {round.official_caption ?? "No official caption"} ·{" "}
                                                        {round.captioning_seconds}s caption / {round.voting_seconds}s
                                                        vote
                                                    </span>
                                                </div>
                                                {round.state === "pending" && (
                                                    <div className="round-item-actions">
                                                        <button
                                                            className="icon-button"
                                                            type="button"
                                                            disabled={busy || !canWrite}
                                                            title="Edit round settings"
                                                            onClick={() => void editRound(round)}
                                                        >
                                                            <Pencil aria-hidden="true" />
                                                        </button>
                                                        <button
                                                            className="icon-button"
                                                            type="button"
                                                            disabled={busy || !canWrite || index === 0}
                                                            title="Move round up"
                                                            onClick={() =>
                                                                void roundCommand({
                                                                    action: "reorder",
                                                                    roundId: round.round_id,
                                                                    position: index - 1,
                                                                })
                                                            }
                                                        >
                                                            <ArrowUp aria-hidden="true" />
                                                        </button>
                                                        <button
                                                            className="icon-button"
                                                            type="button"
                                                            disabled={busy || !canWrite || index === rounds.length - 1}
                                                            title="Move round down"
                                                            onClick={() =>
                                                                void roundCommand({
                                                                    action: "reorder",
                                                                    roundId: round.round_id,
                                                                    position: index + 1,
                                                                })
                                                            }
                                                        >
                                                            <ArrowDown aria-hidden="true" />
                                                        </button>
                                                        <button
                                                            className="icon-button"
                                                            type="button"
                                                            disabled={busy || !canWrite}
                                                            title="Duplicate round"
                                                            onClick={() =>
                                                                void roundCommand({
                                                                    action: "duplicate",
                                                                    roundId: round.round_id,
                                                                })
                                                            }
                                                        >
                                                            <Copy aria-hidden="true" />
                                                        </button>
                                                        <button
                                                            className="icon-button"
                                                            type="button"
                                                            disabled={busy || !canWrite}
                                                            title="Delete round"
                                                            onClick={() =>
                                                                void roundCommand({
                                                                    action: "delete",
                                                                    roundId: round.round_id,
                                                                })
                                                            }
                                                        >
                                                            <Trash2 aria-hidden="true" />
                                                        </button>
                                                    </div>
                                                )}
                                            </article>
                                        ))
                                    )}
                                </div>
                            </section>
                            {(party.game_session_state === "setup" ||
                                party.game_session_state === "lobby" ||
                                (party.game_session_state === "live" &&
                                    !rounds.some((round) => round.state === "active"))) && (
                                <section>
                                    <div className="round-pane-heading">
                                        <span>Template catalog</span>
                                        <strong>{availableTemplates.length}</strong>
                                    </div>
                                    {availableTemplates.filter((template) => template.official_caption).length > 1 && (
                                        <button
                                            className="back-link"
                                            type="button"
                                            disabled={busy || !canWrite}
                                            onClick={() =>
                                                void addRandomRounds(
                                                    availableTemplates
                                                        .filter((template) => template.official_caption)
                                                        .map((template) => template.template_id),
                                                )
                                            }
                                        >
                                            Add{" "}
                                            {Math.min(
                                                3,
                                                availableTemplates.filter((template) => template.official_caption)
                                                    .length,
                                            )}{" "}
                                            random rounds
                                        </button>
                                    )}
                                    <div className="round-catalog-list">
                                        {availableTemplates.map((template) => (
                                            <article className="round-catalog-item" key={template.template_id}>
                                                <Image
                                                    className="template-thumbnail"
                                                    src={`/api/pictures/${template.template_id}`}
                                                    alt={`Preview of ${template.name}`}
                                                    width={88}
                                                    height={64}
                                                    unoptimized
                                                />
                                                <div>
                                                    <strong>{template.name}</strong>
                                                    <span>
                                                        {template.official_caption ? (
                                                            template.official_caption
                                                        ) : (
                                                            <span className="status-notice status-error">
                                                                Missing official caption
                                                            </span>
                                                        )}
                                                    </span>
                                                </div>
                                                <button
                                                    className="icon-button"
                                                    disabled={busy || !canWrite || !template.official_caption}
                                                    type="button"
                                                    title={
                                                        template.official_caption
                                                            ? `Add ${template.name}`
                                                            : `${template.name} needs an official caption before it can be added`
                                                    }
                                                    aria-label={`Add ${template.name}`}
                                                    onClick={() =>
                                                        void roundCommand({
                                                            action: "add",
                                                            templateId: template.template_id,
                                                        })
                                                    }
                                                >
                                                    <Plus aria-hidden="true" />
                                                </button>
                                            </article>
                                        ))}
                                    </div>
                                </section>
                            )}
                        </div>
                    </div>
                </section>
                <aside className="dashboard-rail">
                    <span className="rail-label">Party telemetry</span>
                    <dl className="monitor-list">
                        <div>
                            <dt>Party code</dt>
                            <dd>{party.party_code}</dd>
                        </div>
                        <div>
                            <dt>State</dt>
                            <dd>{party.game_session_state}</dd>
                        </div>
                        <div>
                            <dt>Revision</dt>
                            <dd>{party.revision}</dd>
                        </div>
                    </dl>
                    <span className="rail-label">Player roster</span>
                    <div className="roster-list">
                        {roster
                            .filter((member) => member.member_id && member.access_status === "joined")
                            .map((member) => (
                                <div className="roster-row" key={member.member_id}>
                                    <span
                                        className="roster-color"
                                        style={{ backgroundColor: member.color }}
                                        aria-hidden="true"
                                    />
                                    <div>
                                        <strong>{member.nickname}</strong>
                                        <span>
                                            {member.ready ? "Ready" : "Waiting"} · Score {member.score}
                                        </span>
                                    </div>
                                    <button
                                        className="icon-button"
                                        type="button"
                                        disabled={busy || busyMemberId === member.member_id || !canWrite}
                                        onClick={() => void setMemberAccess(member)}
                                        title={`Remove ${member.nickname}`}
                                        aria-label={`Remove ${member.nickname}`}
                                    >
                                        <UserRoundX aria-hidden="true" />
                                    </button>
                                </div>
                            ))}
                    </div>
                    {roster.some((member) => member.access_status === "removed") && (
                        <>
                            <span className="rail-label">Removed</span>
                            <div className="roster-list">
                                {roster
                                    .filter((member) => member.access_status === "removed")
                                    .map((member) => (
                                        <div className="roster-row roster-row-removed" key={member.member_id}>
                                            <div>
                                                <strong>{member.nickname}</strong>
                                                <span>Score {member.score}</span>
                                            </div>
                                            <button
                                                className="icon-button"
                                                type="button"
                                                disabled={busy || busyMemberId === member.member_id || !canWrite}
                                                onClick={() => void setMemberAccess(member)}
                                                title={`Let ${member.nickname} back in`}
                                                aria-label={`Let ${member.nickname} back in`}
                                            >
                                                <UserRoundPlus aria-hidden="true" />
                                            </button>
                                        </div>
                                    ))}
                            </div>
                        </>
                    )}
                </aside>
            </div>
        </main>
    );
}
