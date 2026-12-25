import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { DuelScreenView } from "@/components/duel/duel-screen";
import { toDuelScreen } from "@/lib/duel/game";
import { getGame } from "@/lib/duel/store";

export const metadata: Metadata = { title: "Duell um die Geld" };

export default async function DuelDisplayPage({ params }: { params: Promise<{ gameId: string }> }) {
    const id = z
        .string()
        .uuid()
        .safeParse((await params).gameId);
    const game = id.success ? await getGame(id.data) : null;
    if (!game) notFound();
    return <DuelScreenView gameId={game.id} initialScreen={toDuelScreen(game.title, game.revision, game.state)} />;
}
