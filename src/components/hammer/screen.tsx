"use client";

import { useEffect, useState } from "react";
import { Confetti } from "@/components/ui/confetti";
import { ScreenControls } from "@/components/ui/screen-controls";
import { useTicking, useTimeView } from "@/lib/realtime/use-time-view";
import { useRefetchAt } from "@/lib/realtime/use-refetch-at";
import type { HammerScreen } from "@/lib/hammer/game";
import { useGameSounds } from "@/lib/ui/use-game-sounds";
import { useStayAwake } from "@/lib/ui/use-stay-awake";
import { countdown } from "./countdown";
import { euro, ItemPicture, Stars } from "./parts";

// The show is drawn once at 1280×720 and scaled to whatever the screen is.
function useStageScale() {
    const [scale, setScale] = useState(1);
    useEffect(() => {
        const fit = () => setScale(Math.min(window.innerWidth / 1280, window.innerHeight / 720));
        fit();
        window.addEventListener("resize", fit);
        return () => window.removeEventListener("resize", fit);
    }, []);
    return scale;
}

export function HammerScreenView({ gameId, initial }: { gameId: string; initial: HammerScreen }) {
    useStayAwake(() => undefined);
    const { view, refetch, serverNow } = useTimeView<HammerScreen>({
        gameId,
        url: `/api/hammer/screen/${gameId}`,
        initial,
    });
    const screen = view ?? initial;
    const { lot, reveal } = screen;
    useRefetchAt(lot?.endsAt ?? null, refetch, serverNow);
    const now = useTicking(lot?.endsAt != null, serverNow);
    const scale = useStageScale();
    const running = lot?.status === "open" ? lot : null;
    const clock = running && countdown(running.endsAt, running.pausedLeft, now || screen.serverNow, screen.seconds);
    // A tone per bid and per uncovered item, a low one when the hammer falls.
    const sound = useGameSounds(
        lot?.status === "sold" ? 0 : (clock?.seconds ?? null),
        Boolean(reveal?.ranking),
        screen.lots * 10_000_000 + (lot?.price ?? 0) + (reveal?.shown ?? 0),
    );

    const corner = reveal
        ? reveal.total > 0 && !reveal.ranking
            ? `Abrechnung ${reveal.shown} von ${reveal.total}`
            : "Endstand"
        : screen.lots > 0
          ? `Posten ${screen.lots}`
          : `${screen.players.length} Bieter`;

    return (
        <main className="ham-screen" lang="de">
            <div className="ham-stage" style={{ transform: `translate(-50%, -50%) scale(${scale})` }}>
                <header>
                    <span>Unter dem Hammer</span>
                    <span>{corner}</span>
                </header>

                {reveal ? (
                    <Reveal reveal={reveal} />
                ) : lot && lot.status === "open" && clock ? (
                    <>
                        <div className="ham-lot">
                            <ItemPicture src={lot.picture} alt={lot.title} />
                            <div>
                                <h1>{lot.title}</h1>
                                <Stars stars={lot.stars} ratings={lot.ratings} long />
                                <p className="ham-description">{lot.description}</p>
                                <div className="ham-bidbox" role="status">
                                    <small>{lot.leader ? "Höchstgebot" : "Noch kein Gebot"}</small>
                                    <strong key={lot.price}>{euro(lot.price)}</strong>
                                    <span>{lot.leader ? `von ${lot.leader}` : ""}</span>
                                </div>
                            </div>
                        </div>
                        <div className="ham-run">
                            <h2>{lot.leader || lot.paused ? clock.call : "Wer macht den Anfang?"}</h2>
                            <div className="ham-time" aria-hidden="true">
                                <i style={{ width: `${clock.share * 100}%` }} />
                            </div>
                        </div>
                    </>
                ) : lot?.status === "sold" ? (
                    <div className="ham-center" role="status">
                        <div className="ham-sold">
                            <ItemPicture src={lot.picture} alt={lot.title} />
                            <h1>Verkauft!</h1>
                        </div>
                        <h2>
                            {lot.leader} zahlt {euro(lot.price)}
                        </h2>
                        <p>Was das wirklich wert ist, erfahrt ihr ganz am Ende.</p>
                    </div>
                ) : screen.lots === 0 ? (
                    <div className="ham-center">
                        <h1>Unter dem Hammer</h1>
                        <p>
                            Ihr bietet auf Gegenstände, deren Wert keiner kennt. Am Ende zählt euer Restgeld plus der
                            wahre Wert aller Stücke. Wer dann am meisten hat, gewinnt.
                        </p>
                        <h2>Jeder startet mit {euro(screen.startMoney)}</h2>
                        <p>{screen.players.join(" · ")}</p>
                    </div>
                ) : (
                    <div className="ham-center" role="status">
                        <h1>{lot?.status === "unsold" ? "Niemand bietet." : "Der Auktionator sucht aus …"}</h1>
                        <p>Haltet euer Geld bereit.</p>
                    </div>
                )}

                <footer>
                    <ScreenControls
                        sound={sound}
                        labels={{ soundOn: "Ton an", soundOff: "Ton aus", fullscreen: "Vollbild" }}
                    />
                </footer>
            </div>
        </main>
    );
}

function Reveal({ reveal }: { reveal: NonNullable<HammerScreen["reveal"]> }) {
    const { sale, ranking } = reveal;
    const profit = sale ? sale.value - sale.price : 0;
    const gain = profit < 0 ? `−${euro(-profit)}` : `+${euro(profit)}`;
    if (ranking) {
        const best = ranking[0]?.total;
        const winners = ranking.filter((player) => player.total === best).map((player) => player.name);
        return (
            <div className="ham-center">
                <h1>
                    {winners.length ? `${winners.join(" & ")} ${winners.length > 1 ? "gewinnen" : "gewinnt"}!` : ""}
                </h1>
                <ol className="ham-ranking">
                    {ranking.map((player) => (
                        <li key={player.name} className={player.total === best ? "first" : undefined}>
                            <span>{player.name}</span>
                            <small>
                                {euro(player.money)} Geld + {euro(player.goods)} Stücke
                            </small>
                            <strong>{euro(player.total)}</strong>
                        </li>
                    ))}
                </ol>
                {sale && (
                    <p>
                        Zuletzt: {sale.title} war {euro(sale.value)} wert, {sale.winner} zahlte {euro(sale.price)}.
                    </p>
                )}
                <Confetti />
            </div>
        );
    }
    if (!sale)
        return (
            <div className="ham-center">
                <h1>Jetzt wird abgerechnet</h1>
                <p>Was waren eure Stücke wirklich wert?</p>
            </div>
        );
    return (
        <div className="ham-center" key={reveal.shown} role="status">
            <div className="ham-sold">
                <ItemPicture src={sale.picture} alt={sale.title} />
                <h2>{sale.title}</h2>
            </div>
            <div className="ham-worth">
                <p>
                    Bezahlt <strong>{euro(sale.price)}</strong> Wahrer Wert{" "}
                    <strong className="gold">{euro(sale.value)}</strong>
                </p>
                <h2 className={profit < 0 ? "loss" : "win"}>
                    {gain} für {sale.winner}
                </h2>
            </div>
        </div>
    );
}
