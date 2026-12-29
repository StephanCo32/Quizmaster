import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { HammerHostControl } from "@/components/hammer/host-control";
import { GameShell } from "@/components/party-game/game-shell";
import { ChangeGame } from "@/components/party-game/change-game";
import { getHost } from "@/lib/host/session";
import { firstHostView, getHammerGame, listItems } from "@/lib/hammer/store";
import { partyOfGame } from "@/lib/party-game/store";

export const metadata: Metadata = { title: "Unter dem Hammer" };

export default async function HammerControlPage({ params }: { params: Promise<{ gameId: string }> }) {
    const { gameId } = await params;
    const host = await getHost();
    if (!host) redirect(`/host?next=/host/hammer/${encodeURIComponent(gameId)}`);
    const game = z.string().uuid().safeParse(gameId).success ? await getHammerGame(gameId, host.id) : null;
    if (!game) notFound();
    const party = await partyOfGame("hammer", game.id);
    return (
        <GameShell kind="hammer" nav={party && <ChangeGame partyId={party.id} label="Spiel wechseln" />}>
            <HammerHostControl gameId={game.id} initial={firstHostView(game)} items={await listItems(host.id)} />
        </GameShell>
    );
}
