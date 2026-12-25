import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { ZeitScreen } from "@/components/zeit/screen";
import { firstScreen, getTimeGame } from "@/lib/zeit/store";

export const metadata: Metadata = { title: "Zeitauktion" };

export default async function ZeitDisplayPage({ params }: { params: Promise<{ gameId: string }> }) {
    const { gameId } = await params;
    const game = z.string().uuid().safeParse(gameId).success ? await getTimeGame(gameId) : null;
    if (!game) notFound();
    return <ZeitScreen gameId={game.id} initial={firstScreen(game)} />;
}
