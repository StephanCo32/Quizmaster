import type { Metadata } from "next";
import { HostDashboard } from "@/components/host/host-dashboard";
import { HostSignIn } from "@/components/host/host-sign-in";
import { listHostParties } from "@/lib/host/parties";
import { getContentAdmin, getHost } from "@/lib/host/session";
import { partyKinds } from "@/lib/party-game/store";

export const metadata: Metadata = { title: "Host" };

export default async function HostPage({
    searchParams,
}: {
    searchParams: Promise<{ next?: string; authError?: string }>;
}) {
    const host = await getHost();
    const query = await searchParams;

    if (!host) {
        return <HostSignIn nextPath={query.next} callbackFailed={query.authError === "callback"} />;
    }

    const [parties, contentAdmin] = await Promise.all([listHostParties(host.id), getContentAdmin()]);
    const games = await partyKinds(parties.map((party) => party.party_id));
    return (
        <HostDashboard
            games={games}
            hostEmail={host.email ?? "Authenticated Host"}
            parties={parties}
            isContentAdmin={Boolean(contentAdmin)}
        />
    );
}
