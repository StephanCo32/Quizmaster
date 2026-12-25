"use client";

import { Mail, Radio } from "lucide-react";
import Link from "next/link";
import { useState, type FormEvent } from "react";

type HostSignInProps = {
    nextPath?: string;
    callbackFailed?: boolean;
    initialStatus?: "idle" | "sending" | "sent" | "error";
};

export function HostSignIn({ nextPath = "/host", callbackFailed = false, initialStatus = "idle" }: HostSignInProps) {
    const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">(
        callbackFailed ? "error" : initialStatus,
    );
    const [adminLogin, setAdminLogin] = useState(false);

    async function requestMagicLink(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setStatus("sending");
        const formData = new FormData(event.currentTarget);

        const response = await fetch("/api/auth/magic-link", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
                email: formData.get("email"),
                next: nextPath,
                admin: adminLogin,
                ...(adminLogin ? { secret: formData.get("secret") } : {}),
            }),
        });

        if (!response.ok) {
            setStatus("error");
            return;
        }

        setStatus("sent");
        if (adminLogin) window.location.assign(nextPath);
    }

    return (
        <main className="broadcast-shell auth-screen">
            <header className="broadcast-header">
                <Link className="broadcast-brand" href="/">
                    <span className="broadcast-mark">Q</span>
                    <span>Quizmaster</span>
                </Link>
                <span className="signal-chip">
                    <Radio size={16} /> Host-Bereich
                </span>
            </header>
            <section className="auth-grid">
                <div className="auth-intro">
                    <p className="broadcast-kicker">Zur Spielleitung</p>
                    <h1>Hol die Runde ran.</h1>
                    <p>Melde dich mit einem Einmal-Link an, leg Lobbys an und leite die Spiele.</p>
                </div>
                <form className="broadcast-panel auth-panel" onSubmit={requestMagicLink}>
                    <div className="panel-heading">
                        <Mail aria-hidden="true" />
                        <div>
                            <span>Anmeldung</span>
                            <h2>{adminLogin ? "Admin-Anmeldung" : "Link per E-Mail"}</h2>
                        </div>
                    </div>
                    <label htmlFor="host-email">Deine E-Mail</label>
                    <input
                        id="host-email"
                        name="email"
                        type="email"
                        autoComplete="email"
                        required
                        disabled={status === "sending" || status === "sent"}
                    />
                    {adminLogin && (
                        <>
                            <label htmlFor="admin-secret">Admin-Geheimwort</label>
                            <input
                                id="admin-secret"
                                name="secret"
                                type="password"
                                autoComplete="current-password"
                                required
                                disabled={status === "sending" || status === "sent"}
                            />
                        </>
                    )}
                    <button
                        className="broadcast-action"
                        type="submit"
                        disabled={status === "sending" || status === "sent"}
                    >
                        <Mail size={19} aria-hidden="true" />
                        {status === "sending"
                            ? "Wird angemeldet …"
                            : status === "sent"
                              ? "Angemeldet"
                              : adminLogin
                                ? "Als Admin anmelden"
                                : "Anmelde-Link schicken"}
                    </button>
                    <button
                        className="back-link"
                        type="button"
                        disabled={status === "sending" || status === "sent"}
                        onClick={() => setAdminLogin((current) => !current)}
                    >
                        {adminLogin ? "Normale Anmeldung" : "Als Admin anmelden"}
                    </button>
                    <div className={`status-notice status-${status}`} role="status" aria-live="polite">
                        {status === "idle" &&
                            (adminLogin
                                ? "Gib das Admin-Geheimwort ein, um dich auf diesem Gerät anzumelden."
                                : "Öffne den Link in genau diesem Browser.")}
                        {status === "sending" && (adminLogin ? "Zugang wird geprüft …" : "Link wird angefordert …")}
                        {status === "sent" &&
                            (adminLogin
                                ? "Angemeldet. Die Startseite öffnet sich …"
                                : "Schau in dein Postfach. Nach dem Öffnen des Links kannst du diesen Tab schließen.")}
                        {status === "error" && "Das hat nicht geklappt. Prüfe die Adresse und versuch es noch einmal."}
                    </div>
                </form>
            </section>
        </main>
    );
}
