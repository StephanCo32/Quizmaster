import type { MetadataRoute } from "next";

// Lets a phone put the game on its home screen and open it without browser bars.
export default function manifest(): MetadataRoute.Manifest {
    return {
        name: "Quizmaster",
        short_name: "Quizmaster",
        description: "Partyspiele für Leute, die im selben Raum sitzen.",
        lang: "de",
        start_url: "/",
        display: "standalone",
        background_color: "#140a2a",
        theme_color: "#140a2a",
        // The mark keeps clear of the edges, so Android may crop the same picture into its own shape.
        icons: [
            { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
            { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
            { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
    };
}
