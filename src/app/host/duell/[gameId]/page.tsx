import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { DuelAdminShell } from "@/components/duel/admin-shell";
import { GameControl } from "@/components/duel/game-control";
import { getGame, listQuestions } from "@/lib/duel/store";
import { getHost } from "@/lib/host/session";

export const metadata: Metadata = { title: "Spielleitung · Duell um die Geld" };

export default async function DuelControlPage({ params }: { params: Promise<{ gameId: string }> }) {
    const id = z.string().uuid().safeParse((await params).gameId);
    if (!id.success) notFound();
    const host = await getHost();
    if (!host) redirect(`/host?next=/host/duell/${id.data}`);
    const [game, questions] = await Promise.all([getGame(id.data, host.id), listQuestions(host.id)]);
    if (!game) notFound();
    return <DuelAdminShell><GameControl initialGame={game} questions={questions} /></DuelAdminShell>;
}
