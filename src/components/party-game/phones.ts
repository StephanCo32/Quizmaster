import { HammerPhone } from "@/components/hammer/phone";
import { CallPhone } from "@/components/leitung/phone";
import { RangeleiPhone } from "@/components/rangelei/phone";
import { WallPhone } from "@/components/wall/phone";
import { Buzzer } from "@/components/zeit/buzzer";
import type { RecordedKind } from "@/lib/party-game/games";
import type { ComponentType } from "react";

type Seat = { token: string; name: string };

// The phone of each game. Null: the game has none, its Players watch the TV.
export const PHONES: Record<RecordedKind, ComponentType<{ gameId: string; seat: Seat }> | null> = {
    duell: null,
    zeit: Buzzer,
    leitung: CallPhone,
    hammer: HammerPhone,
    rangelei: RangeleiPhone,
    wall: WallPhone,
};
