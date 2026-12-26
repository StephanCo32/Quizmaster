import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { HammerScreenView } from "@/components/hammer/screen";
import { firstScreen, getHammerGame } from "@/lib/hammer/store";

export const metadata: Metadata = { title: "Unter dem Hammer · Anzeige" };

export default async function HammerDisplayPage({ params }: { params: Promise<{ gameId: string }> }) {
    const { gameId } = await params;
    const game = z.string().uuid().safeParse(gameId).success ? await getHammerGame(gameId) : null;
    if (!game) notFound();
    return <HammerScreenView gameId={game.id} initial={firstScreen(game)} />;
}
