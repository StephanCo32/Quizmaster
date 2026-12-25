import type { Metadata } from "next";
import { TemplateCatalog } from "@/components/host/template-catalog";
import { listPictureCaptionTemplates } from "@/lib/admin/templates";
import { getContentAdmin } from "@/lib/host/session";

export const metadata: Metadata = { title: "Quizmaster-Bilder" };

export default async function TemplatesPage() {
    const admin = await getContentAdmin();
    if (!admin)
        return (
            <main className="broadcast-shell">
                <section className="dashboard-stage">
                    <h1>Nicht gefunden</h1>
                    <p>Dieses Konto hat keinen Admin-Zugang.</p>
                </section>
            </main>
        );
    return <TemplateCatalog initialTemplates={await listPictureCaptionTemplates(admin.id)} />;
}
