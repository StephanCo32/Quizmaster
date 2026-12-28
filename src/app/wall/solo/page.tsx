import type { Metadata } from "next";
import { SoloWall } from "@/components/wall/solo";

export const metadata: Metadata = { title: "Wall Go gegen den Computer" };

export default function SoloWallPage() {
    return <SoloWall />;
}
