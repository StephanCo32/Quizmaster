import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OpenWallRound } from "@/components/wall/open";
import { findOpenWallGame } from "@/lib/wall/store";

export const metadata: Metadata = { title: "Wall Go" };

export default async function OpenWallPage({
    params,
    searchParams,
}: {
    params: Promise<{ code: string }>;
    // Somebody who typed the code on the start page has named themselves there.
    searchParams: Promise<{ name?: string }>;
}) {
    const code = (await params).code.toUpperCase();
    const gameId = await findOpenWallGame(code);
    if (!gameId) notFound();
    const { name } = await searchParams;
    return <OpenWallRound code={code} gameId={gameId} name={typeof name === "string" ? name.slice(0, 30) : ""} />;
}
