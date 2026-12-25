import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { ZeitHostControl } from "@/components/zeit/host-control";
import { ZeitShell } from "@/components/zeit/shell";
import { getHost } from "@/lib/host/session";
import { firstHostView, getTimeGame } from "@/lib/zeit/store";

export const metadata: Metadata = { title: "Zeitauktion" };

export default async function ZeitControlPage({ params }: { params: Promise<{ gameId: string }> }) {
    const { gameId } = await params;
    const host = await getHost();
    if (!host) redirect(`/host?next=/host/zeit/${encodeURIComponent(gameId)}`);
    const game = z.string().uuid().safeParse(gameId).success ? await getTimeGame(gameId, host.id) : null;
    if (!game) notFound();
    return (
        <ZeitShell>
            <ZeitHostControl gameId={game.id} title={game.title} initial={firstHostView(game)} />
        </ZeitShell>
    );
}
