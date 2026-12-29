import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { TopicLibrary } from "@/components/leitung/library";
import { GameShell } from "@/components/party-game/game-shell";
import { getHost } from "@/lib/host/session";
import { ensureTopics, listTopics } from "@/lib/leitung/store";

export const metadata: Metadata = { title: "Heiße Leitung" };

export default async function LeitungPage() {
    const host = await getHost();
    if (!host) redirect("/host?next=/host/leitung");
    await ensureTopics(host.id);
    return (
        <GameShell kind="leitung">
            <TopicLibrary initial={await listTopics(host.id)} />
        </GameShell>
    );
}
