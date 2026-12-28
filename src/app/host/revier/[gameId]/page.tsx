import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { ChangeGame } from "@/components/party-game/change-game";
import { WallHostControl } from "@/components/wall/host-control";
import { getHost } from "@/lib/host/session";
import { partyOfGame } from "@/lib/party-game/store";
import { firstWallView, getSettledWallGame } from "@/lib/wall/store";

export const metadata: Metadata = { title: "Revier" };

export default async function WallControlPage({ params }: { params: Promise<{ gameId: string }> }) {
    const { gameId } = await params;
    const host = await getHost();
    if (!host) redirect(`/host?next=/host/revier/${encodeURIComponent(gameId)}`);
    const game = z.string().uuid().safeParse(gameId).success ? await getSettledWallGame(gameId, host.id) : null;
    if (!game) notFound();
    const party = await partyOfGame("revier", game.id);
    return (
        <WallHostControl
            gameId={game.id}
            initial={firstWallView(game)}
            nav={party && <ChangeGame partyId={party.id} label="Spiel wechseln" />}
        />
    );
}
