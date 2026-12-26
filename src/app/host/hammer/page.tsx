import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ItemLibrary } from "@/components/hammer/library";
import { HammerShell } from "@/components/hammer/shell";
import { getHost } from "@/lib/host/session";
import { ensureItems, listItems } from "@/lib/hammer/store";

export const metadata: Metadata = { title: "Unter dem Hammer" };

export default async function HammerPage() {
    const host = await getHost();
    if (!host) redirect("/host?next=/host/hammer");
    await ensureItems(host.id);
    return (
        <HammerShell>
            <ItemLibrary initial={await listItems(host.id)} />
        </HammerShell>
    );
}
