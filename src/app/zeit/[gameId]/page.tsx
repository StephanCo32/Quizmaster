import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { Buzzer } from "@/components/zeit/buzzer";
import { getTimeGame } from "@/lib/zeit/store";

export const metadata: Metadata = { title: "Zeitauktion" };

export default async function ZeitPlayPage({ params }: { params: Promise<{ gameId: string }> }) {
    const { gameId } = await params;
    if (!z.string().uuid().safeParse(gameId).success || !(await getTimeGame(gameId))) notFound();
    return <Buzzer gameId={gameId} />;
}
