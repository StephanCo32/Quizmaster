import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DuelAdminShell } from "@/components/duel/admin-shell";
import { QuestionLibrary } from "@/components/duel/question-library";
import { listQuestions } from "@/lib/duel/store";
import { getHost } from "@/lib/host/session";

export const metadata: Metadata = { title: "Fragen · Duell um die Geld" };

export default async function DuelQuestionsPage() {
    const host = await getHost();
    if (!host) redirect("/host?next=/host/duell/fragen");
    return <DuelAdminShell><QuestionLibrary initialQuestions={await listQuestions(host.id)} /></DuelAdminShell>;
}
