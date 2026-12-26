// The Host's bookmarklet reads an open Amazon product page in the Host's own browser and hands what it
// found to the item form, in the part of the address that is never sent to a server.
import { parseEuros, type ItemInput } from "./items";

export const IMPORT_KEY = "#amazon=";

export function bookmarklet(appOrigin: string) {
    const code = [
        "(()=>{",
        "const q=s=>document.querySelector(s),c=n=>(n?.textContent||'').trim().replace(/\\s+/g,' '),t=s=>c(q(s));",
        "if(!q('#productTitle'))return alert('Das ist keine Amazon-Produktseite.');",
        "const i=q('#landingImage');",
        "const d={name:t('#productTitle'),",
        "price:t('#corePriceDisplay_desktop_feature_div .a-offscreen, #corePrice_feature_div .a-offscreen'),",
        "stars:q('#acrPopover')?.title||'',",
        "ratings:t('#acrCustomerReviewText'),",
        "image:i?.dataset.oldHires||i?.src||'',",
        "text:[...document.querySelectorAll('#feature-bullets li')].slice(0,3).map(c).join(' '),",
        "url:location.href};",
        `const u='${appOrigin}/host/hammer${IMPORT_KEY}'+encodeURIComponent(JSON.stringify(d));`,
        "if(!window.open(u,'_blank'))location.href=u",
        "})()",
    ].join("");
    return `javascript:${code}`;
}

// The short address of the product, without the tracking around it.
function productLink(url: string) {
    try {
        const { origin, pathname, protocol } = new URL(url);
        if (protocol !== "https:") return "";
        const id = pathname.match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})/);
        return id ? `${origin}/dp/${id[1]}` : `${origin}${pathname}`;
    } catch {
        return "";
    }
}

// Amazon's picture addresses name the size; a smaller one is enough here.
function smallPicture(url: string) {
    if (!url.startsWith("https://")) return "";
    return url.replace(/\/images\/W\/[^/]+\/images\/I\//, "/images/I/").replace(/\._[A-Z0-9_,]+_\./, "._AC_SL600_.");
}

// What the form is filled with; anything missing on the page stays empty.
export function fromAmazon(hash: string): Partial<ItemInput> | null {
    if (!hash.startsWith(IMPORT_KEY)) return null;
    let data: Record<string, unknown>;
    try {
        data = JSON.parse(decodeURIComponent(hash.slice(IMPORT_KEY.length)));
    } catch {
        return null;
    }
    const text = (key: string) => (typeof data?.[key] === "string" ? (data[key] as string).trim() : "");
    if (!text("name")) return null;
    const stars = Number(
        text("stars")
            .match(/\d+([.,]\d+)?/)?.[0]
            .replace(",", ".") ?? 0,
    );
    const value = parseEuros(text("price"));
    return {
        title: text("name").slice(0, 120),
        description: text("text").slice(0, 500),
        picture: smallPicture(text("image")),
        stars: Math.min(5, Math.round(stars * 2) / 2),
        ratings: Number(text("ratings").replace(/\D/g, "")),
        ...(value !== null && { value }),
        source: productLink(text("url")).slice(0, 500),
    };
}
