"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { hostSituation, sendHostCommand, type HostView } from "@/lib/host/retry";
import { canWriteLobby } from "@/lib/realtime/lobby-subscription";
import { useLobbySynchronization } from "@/lib/realtime/use-lobby-synchronization";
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
import { send } from "@/lib/ui/send";
import { useCancelledRound } from "@/lib/ui/use-cancelled-round";

const CHANGED = "Gerade hat sich etwas geändert. Schau kurz hin und drück noch einmal.";

function pickRandom(items: string[], count: number) {
    return [...items].sort(() => Math.random() - 0.5).slice(0, count);
}

export type HostPartyProps = {
    party: PartyProjection;
    roster: PartyMemberProjection[];
    rounds: PictureCaptionRound[];
    templates: HostPictureCaptionTemplate[];
    initialSubmissions: PictureCaptionSubmission[];
    initialCompletion: HostPictureCaptionCompletion | null;
    initialBallots: HostPictureCaptionBallot[];
    initialRevealCandidates: HostPictureCaptionRevealCandidate[];
};

export type HostParty = ReturnType<typeof useHostParty>;

// Everything the Host view knows and can do; the panels next to this file only draw it.
export function useHostParty({
    party: initialParty,
    roster: initialRoster,
    rounds: initialRounds,
    templates: initialTemplates,
    initialSubmissions,
    initialCompletion,
    initialBallots,
    initialRevealCandidates,
}: HostPartyProps) {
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
        cancelLabel?: string;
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
            setError(response.status === 409 ? CHANGED : "Das konnte nicht gespeichert werden.");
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
                title: "Spieler entfernen?",
                message: `${member.nickname} aus der Lobby entfernen?`,
                confirmLabel: "Entfernen",
                cancelLabel: "Abbrechen",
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
            setError("Der Browser hat den neuen Tab blockiert. Erlaube Pop-ups für diese Seite.");
            return;
        }
        const response = await send("/api/display/session", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ partyId: party.party_id, commandId: crypto.randomUUID(), keepHost: true }),
        });
        if (!response.ok) {
            tab.close();
            setError("Der Fernseher-Bildschirm konnte nicht geöffnet werden.");
            return;
        }
        const { partyCode } = (await response.json()) as { partyCode: string };
        tab.location.href = `/display/${partyCode}`;
    }

    async function rotateCode() {
        setConfirmation({
            title: "Neuer Lobby-Code?",
            message: "Neu Beitretende brauchen dann den neuen Code.",
            confirmLabel: "Neuen Code erzeugen",
            cancelLabel: "Abbrechen",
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
                    ? "Diesem Bild fehlt die Original-Bildunterschrift. Ergänze sie zuerst unter den Quizmaster-Bildern."
                    : response.status === 409
                      ? CHANGED
                      : "Das konnte nicht gespeichert werden.",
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
                throw new Error(response.status === 409 ? CHANGED : "Das konnte nicht gespeichert werden.");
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
                setError(response.status === 409 ? CHANGED : "Das konnte nicht gespeichert werden.");
                break;
            }
            expectedRevision = ((await response.json()) as { sessionRevision?: number }).sessionRevision;
        }
        await refresh().catch(() => undefined);
        setBusy(false);
    }

    function saveRoundEdit(event: FormEvent<HTMLFormElement>) {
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
        if (!response.ok) setError(response.status === 409 ? CHANGED : "Das konnte nicht gespeichert werden.");
        else if (body.action === "close") router.push("/host");
        if (!response.ok || body.action !== "close") await refresh().catch(() => undefined);
        setBusy(false);
    }

    const cancelled = useCancelledRound(
        rounds.find((round) => round.state === "active"),
        party.game_session_state === "live",
    );

    return {
        party,
        roster,
        rounds,
        templates,
        submissions,
        completion,
        ballots,
        revealCandidates,
        busy,
        busyMemberId,
        error,
        confirmation,
        setConfirmation,
        editingRound,
        setEditingRound,
        connectionState,
        canWrite,
        joiningOpen,
        currentRoundIndex,
        nextRoundIndex,
        joinedPlayerCount,
        availableTemplates,
        cancelled,
        refresh,
        command,
        setMemberAccess,
        openDisplay,
        rotateCode,
        roundCommand,
        finishPhase,
        addRandomRounds,
        saveRoundEdit,
        captionCommand,
        lifecycleCommand,
    };
}
