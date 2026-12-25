import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
    title: {
        default: "Quizmaster",
        template: "%s | Quizmaster",
    },
    description: "Partyspiele für Leute, die im selben Raum sitzen.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
    return (
        <html lang="de">
            <body>{children}</body>
        </html>
    );
}
