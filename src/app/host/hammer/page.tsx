import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ItemLibrary } from "@/components/hammer/library";
import { GameShell } from "@/components/party-game/game-shell";
import { getHost } from "@/lib/host/session";
import { ensureItems, listItems } from "@/lib/hammer/store";

export const metadata: Metadata = { title: "Unter dem Hammer" };

export default async function HammerPage() {
    const host = await getHost();
    if (!host) redirect("/host?next=/host/hammer");
    await ensureItems(host.id);
    return (
        <GameShell kind="hammer">
            <ItemLibrary initial={await listItems(host.id)} />
        </GameShell>
    );
}
