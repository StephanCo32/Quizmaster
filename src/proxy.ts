import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { parseEnvironment } from "@/lib/env";

// A page cannot save cookies while it is being built, so a login that has run out is renewed here, before
// the page. Without this a Host who comes back days later never gets past it.
export async function proxy(request: NextRequest) {
    let response = NextResponse.next({ request });
    if (!request.cookies.getAll().some(({ name }) => name.startsWith("sb-"))) return response;

    const environment = parseEnvironment(process.env);
    const supabase = createServerClient(
        environment.NEXT_PUBLIC_SUPABASE_URL,
        environment.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
        {
            cookies: {
                getAll: () => request.cookies.getAll(),
                setAll: (cookiesToSet, headers) => {
                    for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
                    response = NextResponse.next({ request });
                    for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
                    for (const [key, value] of Object.entries(headers)) response.headers.set(key, value);
                },
            },
        },
    );
    await supabase.auth.getUser();
    return response;
}

// The pages that ask who the Host is.
export const config = { matcher: ["/host/:path*", "/display"] };
