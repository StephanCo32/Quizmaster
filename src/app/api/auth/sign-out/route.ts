import { NextResponse, type NextRequest } from "next/server";
import { clearAdminSession } from "@/lib/host/admin-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
    const supabase = await createSupabaseServerClient();
    await supabase.auth.signOut();

    const response = NextResponse.redirect(new URL("/host", request.url), { status: 303 });
    clearAdminSession(response);
    // Also a login too broken to sign out of: this is the way back from the Host's error page.
    for (const { name } of request.cookies.getAll()) if (name.startsWith("sb-")) response.cookies.delete(name);
    return response;
}
