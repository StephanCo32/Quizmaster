import type { Metadata } from "next";
import { Blubb } from "@/components/blubb/blubb";

export const metadata: Metadata = { title: "Tiefenblubb" };

export default function BlubbPage() {
    return <Blubb />;
}
