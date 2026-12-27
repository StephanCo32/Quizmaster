import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ListLibrary } from "@/components/rangelei/library";
import { RangeleiShell } from "@/components/rangelei/shell";
import { getHost } from "@/lib/host/session";
import { ensureLists, listRankLists } from "@/lib/rangelei/store";

export const metadata: Metadata = { title: "Rangelei" };

export default async function RangeleiPage() {
    const host = await getHost();
    if (!host) redirect("/host?next=/host/rangelei");
    await ensureLists(host.id);
    return (
        <RangeleiShell>
            <ListLibrary initial={await listRankLists(host.id)} />
        </RangeleiShell>
    );
}
