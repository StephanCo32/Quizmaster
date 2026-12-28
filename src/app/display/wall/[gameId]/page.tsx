import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { WallScreen } from "@/components/wall/screen";
import { firstWallView, getSettledWallGame } from "@/lib/wall/store";

export const metadata: Metadata = { title: "Wall Go · Anzeige" };

export default async function WallDisplayPage({ params }: { params: Promise<{ gameId: string }> }) {
    const { gameId } = await params;
    const game = z.string().uuid().safeParse(gameId).success ? await getSettledWallGame(gameId) : null;
    if (!game) notFound();
    return <WallScreen gameId={game.id} initial={firstWallView(game)} code={game.code} />;
}
