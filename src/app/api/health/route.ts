import { parseEnvironment } from "../../../lib/env";
import { createSupabaseAdminClient } from "../../../lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function GET() {
    const environment = parseEnvironment(process.env);
    let failureReason = "request_failed";

    try {
        const response = await fetch(
            `${environment.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/health`,
            {
                cache: "no-store",
                headers: {
                    apikey: environment.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
                },
            },
        );

        if (response.ok) {
            // A real read: a daily call of this route (vercel.json) keeps a free Supabase project from pausing.
            const { error } = await createSupabaseAdminClient().from("duel_categories").select("name").limit(1);
            if (!error) return Response.json({ status: "ok", services: { supabase: "ok" } });
            failureReason = "database_read_failed";
        } else {
            failureReason = `http_${response.status}`;
        }
    } catch {
        // The public health response intentionally omits provider error details.
    }

    console.error(
        JSON.stringify({
            event: "health_check_degraded",
            service: "supabase",
            reason: failureReason,
        }),
    );

    return Response.json(
        { status: "degraded", services: { supabase: "unavailable" } },
        { status: 503 },
    );
}