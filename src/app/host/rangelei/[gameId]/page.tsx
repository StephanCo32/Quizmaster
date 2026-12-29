import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { ChangeGame } from "@/components/party-game/change-game";
import { RangeleiHostControl } from "@/components/rangelei/host-control";
import { GameShell } from "@/components/party-game/game-shell";
import { getHost } from "@/lib/host/session";
import { partyOfGame } from "@/lib/party-game/store";
import { firstHostView, getRankGame, listRankLists } from "@/lib/rangelei/store";

export const metadata: Metadata = { title: "Rangelei" };

export default async function RangeleiControlPage({ params }: { params: Promise<{ gameId: string }> }) {
    const { gameId } = await params;
    const host = await getHost();
    if (!host) redirect(`/host?next=/host/rangelei/${encodeURIComponent(gameId)}`);
    const game = z.string().uuid().safeParse(gameId).success ? await getRankGame(gameId, host.id) : null;
    if (!game) notFound();
    const party = await partyOfGame("rangelei", game.id);
    return (
        <GameShell kind="rangelei" nav={party && <ChangeGame partyId={party.id} label="Spiel wechseln" />}>
            <RangeleiHostControl gameId={game.id} initial={firstHostView(game)} lists={await listRankLists(host.id)} />
        </GameShell>
    );
}
