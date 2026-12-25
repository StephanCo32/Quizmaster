import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { DuelAdminShell } from "@/components/duel/admin-shell";
import { QuestionLibrary } from "@/components/duel/question-library";
import { listCategories, listQuestions } from "@/lib/duel/store";
import { getHost } from "@/lib/host/session";

export const metadata: Metadata = { title: "Fragen · Duell um die Geld" };

export default async function DuelQuestionsPage() {
    const host = await getHost();
    if (!host) redirect("/host?next=/host/duell/fragen");
    const [questions, categories] = await Promise.all([listQuestions(host.id), listCategories(host.id)]);
    return (
        <DuelAdminShell>
            <QuestionLibrary initialQuestions={questions} initialCategories={categories} />
        </DuelAdminShell>
    );
}
