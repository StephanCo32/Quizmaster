import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { CallHostControl } from "@/components/leitung/host-control";
import { GameShell } from "@/components/party-game/game-shell";
import { ChangeGame } from "@/components/party-game/change-game";
import { getHost } from "@/lib/host/session";
import { firstHostView, getCallGame, listTopics } from "@/lib/leitung/store";
import { partyOfGame } from "@/lib/party-game/store";

export const metadata: Metadata = { title: "Heiße Leitung" };

export default async function LeitungControlPage({ params }: { params: Promise<{ gameId: string }> }) {
    const { gameId } = await params;
    const host = await getHost();
    if (!host) redirect(`/host?next=/host/leitung/${encodeURIComponent(gameId)}`);
    const game = z.string().uuid().safeParse(gameId).success ? await getCallGame(gameId, host.id) : null;
    if (!game) notFound();
    const party = await partyOfGame("leitung", game.id);
    return (
        <GameShell kind="leitung" nav={party && <ChangeGame partyId={party.id} label="Spiel wechseln" />}>
            <CallHostControl gameId={game.id} initial={firstHostView(game)} topics={await listTopics(host.id)} />
        </GameShell>
    );
}
