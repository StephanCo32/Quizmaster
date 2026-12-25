import Image from "next/image";
import type { ActivePictureCaptionRound } from "@/lib/supabase/database.types";
import type { DisplayParty } from "./use-display-party";

export function CaptioningStage({ display, round }: { display: DisplayParty; round: ActivePictureCaptionRound }) {
    const { party, completion } = display;

    return (
        <section className="display-caption-stage">
            <Image
                className="display-round-image"
                src={`/api/display/${party.party_code}/rounds/${round.round_id}/picture`}
                alt="Picture caption round"
                width={1280}
                height={720}
                unoptimized
            />
            <div className="display-response-count">
                <span className="broadcast-kicker">Captions received</span>
                <strong key={completion?.submission_count ?? 0}>
                    {completion?.submission_count ?? 0}
                    <small> / {completion?.eligible_count ?? 0}</small>
                </strong>
            </div>
        </section>
    );
}
