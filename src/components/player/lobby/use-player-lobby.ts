"use client";

import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useRef, useState, type FormEvent } from "react";
import { isStaleRoster } from "@/lib/player/roster";
import { canWriteLobby } from "@/lib/realtime/lobby-subscription";
import { useLobbySynchronization } from "@/lib/realtime/use-lobby-synchronization";
import type {
    ActivePictureCaptionRound,
    PartyMemberProjection,
    PictureCaptionCandidate,
    PlayerPartySnapshot,
} from "@/lib/supabase/database.types";
import { NO_CONNECTION, send } from "@/lib/ui/send";
import { useCountdown } from "@/lib/ui/use-countdown";
import { useCancelledRound } from "@/lib/ui/use-cancelled-round";

export type PlayerLobbyProps = {
    partyCode: string;
    initialRoster: PartyMemberProjection[];
    initialActiveRound: ActivePictureCaptionRound | null;
    initialSubmission: { caption: string } | null;
    initialCandidates: PictureCaptionCandidate[];
};

export type PlayerLobbyState = ReturnType<typeof usePlayerLobby>;

// Everything the Player's phone knows and can do; the files next to this one only draw it.
export function usePlayerLobby({
    partyCode,
    initialRoster,
    initialActiveRound,
    initialSubmission,
    initialCandidates,
}: PlayerLobbyProps) {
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
                      ? "Die Lobby hat sich geändert. Lade neu und versuch es noch einmal."
                      : "Deine Änderung wurde nicht gespeichert.",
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
                      ? "Du bist noch nicht dran."
                      : payload?.error === "turn_expired"
                        ? "Deine Zeit ist abgelaufen."
                        : payload?.error === "ballot_already_cast"
                          ? "Du hast in dieser Runde schon abgestimmt."
                          : payload?.error === "voting_paused"
                            ? "Die Abstimmung ist angehalten."
                            : "Deine Stimme wurde nicht gespeichert.",
            );
            await refresh().catch(() => undefined);
        } else {
            setSelectedCandidateId(null);
            await refresh().catch(() => undefined);
        }
        setBusy(false);
    }

    function submitCaption(event: FormEvent) {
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
                      ? "Ein bis drei Zeilen innerhalb der Höchstlänge, bitte."
                      : "Die Runde hat sich geändert. Lade neu und versuch es noch einmal.",
            );
        else await refresh().catch(() => undefined);
        setBusy(false);
    }

    return {
        roster,
        member,
        activeRound,
        caption,
        setCaption,
        savedCaption,
        candidates,
        selectedCandidateId,
        setSelectedCandidateId,
        nickname,
        setNickname,
        removed,
        error,
        setError,
        busy,
        canWrite,
        connectionState,
        secondsRemaining,
        cancelled,
        command,
        refresh,
        castBallot,
        submitCaption,
    };
}
