import type { Metadata } from "next";
import { NewWallRound } from "@/components/wall/open";

export const metadata: Metadata = { title: "Wall Go spielen" };

export default function NewWallPage() {
    return <NewWallRound />;
}
