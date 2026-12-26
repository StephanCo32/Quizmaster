import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { CallScreenView } from "@/components/leitung/screen";
import { firstScreen, getCallGame } from "@/lib/leitung/store";

export const metadata: Metadata = { title: "Heiße Leitung · Anzeige" };

export default async function LeitungDisplayPage({ params }: { params: Promise<{ gameId: string }> }) {
    const { gameId } = await params;
    const game = z.string().uuid().safeParse(gameId).success ? await getCallGame(gameId) : null;
    if (!game) notFound();
    return <CallScreenView gameId={game.id} initial={firstScreen(game)} />;
}
