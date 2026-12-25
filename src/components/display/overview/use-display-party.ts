"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useGameSounds } from "@/lib/ui/use-game-sounds";
import { useCountdown } from "@/lib/ui/use-countdown";
import { useCancelledRound } from "@/lib/ui/use-cancelled-round";
import { useLobbySynchronization } from "@/lib/realtime/use-lobby-synchronization";
import type {
    ActivePictureCaptionRound,
    BestCaption,
    DisplayMemberProjection,
    DisplayPartyProjection,
    DisplayPartySnapshot,
    DisplayPictureCaptionCandidate,
    PictureCaptionCompletion,
    PictureCaptionResult,
    PictureCaptionRevealCandidate,
} from "@/lib/supabase/database.types";

export type DisplayOverviewProps = {
    initialBestCaptions?: BestCaption[];
    initialParty: DisplayPartyProjection;
    initialRoster: DisplayMemberProjection[];
    initialActiveRound: ActivePictureCaptionRound | null;
    initialCompletion: PictureCaptionCompletion | null;
    initialCandidates: DisplayPictureCaptionCandidate[];
    initialRevealCandidates: PictureCaptionRevealCandidate[];
    initialResults: PictureCaptionResult[];
};

export type DisplayParty = ReturnType<typeof useDisplayParty>;

// What the shared screen shows, kept up to date; the files next to this one only draw it.
export function useDisplayParty({
    initialParty,
    initialRoster,
    initialActiveRound,
    initialCompletion,
    initialCandidates,
    initialRevealCandidates,
    initialResults,
    initialBestCaptions,
}: DisplayOverviewProps) {
    const router = useRouter();
    const [party, setParty] = useState(initialParty);
    const [roster, setRoster] = useState(initialRoster);
    const [activeRound, setActiveRound] = useState(initialActiveRound);
    const [completion, setCompletion] = useState(initialCompletion);
    const [candidates, setCandidates] = useState(initialCandidates);
    const [revealCandidates, setRevealCandidates] = useState(initialRevealCandidates);
    const [results, setResults] = useState(initialResults);
    const [bestCaptions, setBestCaptions] = useState(initialBestCaptions ?? []);

    async function refresh() {
        const response = await fetch(`/api/display/${party.party_code}`, { cache: "no-store" });
        if (response.status === 404) {
            router.replace("/display");
            throw new Error("display_session_unavailable");
        }
        if (!response.ok) throw new Error("display_projection_unavailable");
        const projection = (await response.json()) as DisplayPartySnapshot;
        if (projection.canonicalCode !== party.party_code) {
            router.replace(`/display/${projection.canonicalCode}`);
            return;
        }
        setParty(projection.party);
        setRoster(projection.roster);
        setActiveRound(projection.activeRound);
        setCompletion(projection.completion);
        setCandidates(projection.candidates);
        setRevealCandidates(projection.revealCandidates);
        setResults(projection.results);
        setBestCaptions(projection.bestCaptions ?? []);
    }

    const connectionState = useLobbySynchronization({
        gameSessionId: party.game_session_id,
        revision: party.session_revision,
        refetch: refresh,
    });
    const deadline = activeRound?.captioning_deadline ?? activeRound?.turn_deadline ?? null;
    const secondsRemaining = useCountdown(
        deadline,
        activeRound?.paused_remaining_seconds ?? activeRound?.turn_paused_remaining_seconds ?? null,
        () => void refresh().catch(() => undefined),
    );
    const sound = useGameSounds(
        deadline ? secondsRemaining : null,
        party.game_session_state === "finished" || activeRound?.phase === "results",
        activeRound?.phase === "revealing"
            ? revealCandidates.filter(
                  (candidate) => candidate.is_official || (candidate.author_nicknames?.length ?? 0) > 0,
              ).length
            : 0,
    );
    const cancelled = useCancelledRound(activeRound, party.game_session_state === "live");

    const ranking = [...roster].sort((a, b) => b.score - a.score);

    return {
        party,
        roster,
        ranking,
        topScore: ranking[0]?.score ?? 0,
        activeRound,
        completion,
        candidates,
        revealCandidates,
        results,
        bestCaptions,
        connectionState,
        deadline,
        secondsRemaining,
        sound,
        cancelled,
    };
}
