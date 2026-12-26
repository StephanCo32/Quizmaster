/* eslint-disable @next/next/no-img-element -- pictures come from any web address and stay as small as they are */

const STAR = "M12 2l3 6.6 7 .8-5.2 4.8 1.4 7.1L12 17.7 5.8 21.3l1.4-7.1L2 9.4l7-.8z";
const five = Array.from({ length: 5 }, (_, i) => (
    <svg key={i} viewBox="0 0 24 24" aria-hidden="true">
        <path d={STAR} fill="currentColor" />
    </svg>
));

// Stars in halves and how many people gave them, the way a shop shows it.
export function Stars({ stars, ratings, long }: { stars: number; ratings: number; long?: boolean }) {
    const value = stars.toLocaleString("de-DE");
    const count = ratings.toLocaleString("de-DE");
    return (
        <span className="ham-stars">
            <span className="ham-stars-row" role="img" aria-label={`${value} von 5 Sternen`}>
                <span>{five}</span>
                <span style={{ width: `${stars * 20}%` }}>{five}</span>
            </span>
            <span>{long ? `${value} / 5 · ${count} Bewertungen` : `${value} (${count})`}</span>
        </span>
    );
}

export function ItemPicture({ src, alt = "", className = "" }: { src: string; alt?: string; className?: string }) {
    if (!src) return <span className={`ham-picture ham-picture-none ${className}`} role="img" aria-label={alt} />;
    return <img className={`ham-picture ${className}`} src={src} alt={alt} referrerPolicy="no-referrer" />;
}

export const euro = (amount: number) => `${amount.toLocaleString("de-DE")} €`;
