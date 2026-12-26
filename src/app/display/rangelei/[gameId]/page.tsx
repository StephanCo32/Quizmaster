import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { RangeleiScreenView } from "@/components/rangelei/screen";
import { firstScreen, getRankGame } from "@/lib/rangelei/store";

export const metadata: Metadata = { title: "Rangelei · Anzeige" };

export default async function RangeleiDisplayPage({ params }: { params: Promise<{ gameId: string }> }) {
    const { gameId } = await params;
    const game = z.string().uuid().safeParse(gameId).success ? await getRankGame(gameId) : null;
    if (!game) notFound();
    return <RangeleiScreenView gameId={game.id} initial={firstScreen(game)} />;
}
