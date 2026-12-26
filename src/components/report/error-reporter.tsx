"use client";

import { useEffect } from "react";
import { flush, report } from "@/lib/report/client";

// Watches every page for crashes and for the network going away.
export function ErrorReporter() {
    useEffect(() => {
        let lostAt: number | null = null;
        const onError = (event: ErrorEvent) => report("error", `${event.message} (${event.filename}:${event.lineno})`);
        const onRejection = (event: PromiseRejectionEvent) => report("error", String(event.reason));
        const onOffline = () => {
            lostAt = Date.now();
        };
        const onOnline = () => {
            if (lostAt !== null) report("connection", `Netz war ${Math.round((Date.now() - lostAt) / 1000)} s weg`);
            lostAt = null;
            void flush();
        };
        window.addEventListener("error", onError);
        window.addEventListener("unhandledrejection", onRejection);
        window.addEventListener("offline", onOffline);
        window.addEventListener("online", onOnline);
        return () => {
            window.removeEventListener("error", onError);
            window.removeEventListener("unhandledrejection", onRejection);
            window.removeEventListener("offline", onOffline);
            window.removeEventListener("online", onOnline);
        };
    }, []);

    return null;
}
