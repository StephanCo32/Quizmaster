import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { ChangeGame } from "@/components/party-game/change-game";
import { DuelAdminShell } from "@/components/duel/admin-shell";
import { GameControl } from "@/components/duel/game-control";
import { categoryNames } from "@/lib/duel/questions";
import { getGame, listCategories, listQuestions } from "@/lib/duel/store";
import { getHost } from "@/lib/host/session";
import { partyOfGame } from "@/lib/party-game/store";

export const metadata: Metadata = { title: "Spielleitung · Duell um die Geld" };

export default async function DuelControlPage({ params }: { params: Promise<{ gameId: string }> }) {
    const id = z
        .string()
        .uuid()
        .safeParse((await params).gameId);
    if (!id.success) notFound();
    const host = await getHost();
    if (!host) redirect(`/host?next=/host/duell/${id.data}`);
    const [game, questions, categories] = await Promise.all([
        getGame(id.data, host.id),
        listQuestions(host.id),
        listCategories(host.id),
    ]);
    if (!game) notFound();
    const party = await partyOfGame("duell", game.id);
    return (
        <DuelAdminShell nav={party && <ChangeGame partyId={party.id} label="Spiel wechseln" />}>
            <GameControl
                initialGame={game}
                questions={questions}
                categoryNames={categoryNames(categories, questions)}
            />
        </DuelAdminShell>
    );
}
