import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
    ...nextVitals,
    ...nextTs,
    // The rules of the games are pure functions: the same code runs on the server, on phones, in a worker
    // and in tests, so it must not depend on any of them.
    {
        files: ["src/lib/*/game.ts", "src/lib/wall/engine.ts"],
        rules: {
            "no-restricted-imports": [
                "error",
                {
                    patterns: [
                        {
                            group: [
                                "react",
                                "react-dom",
                                "next",
                                "next/*",
                                "server-only",
                                "client-only",
                                "@supabase/*",
                                "@/lib/supabase/*",
                                "@/components/*",
                                "**/store",
                            ],
                            message: "Game rules stay pure: no React, Next.js, Supabase or server code here.",
                        },
                    ],
                },
            ],
        },
    },
    // Override default ignores of eslint-config-next.
    globalIgnores([
        // Default ignores of eslint-config-next:
        ".next/**",
        "out/**",
        "build/**",
        "storybook-static/**",
        "supabase/.temp/**",
        "next-env.d.ts",
        "playwright-report/**",
        "test-results/**",
    ]),
]);

export default eslintConfig;
