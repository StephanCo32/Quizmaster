// Enough to tell the phones apart, without keeping the whole browser signature.
export function deviceName(userAgent: string) {
    const system = /iPhone/.test(userAgent)
        ? "iPhone"
        : /iPad/.test(userAgent)
          ? "iPad"
          : /SMART-TV|SmartTV|Tizen|Web0S|webOS|AFT[A-Z]/.test(userAgent)
            ? "Fernseher"
            : /Android/.test(userAgent)
              ? "Android"
              : /Windows/.test(userAgent)
                ? "Windows"
                : /Macintosh/.test(userAgent)
                  ? "Mac"
                  : "Sonstiges";
    const browser = /SamsungBrowser/.test(userAgent)
        ? "Samsung"
        : /Firefox|FxiOS/.test(userAgent)
          ? "Firefox"
          : /Edg/.test(userAgent)
            ? "Edge"
            : /Chrome|CriOS/.test(userAgent)
              ? "Chrome"
              : /Safari/.test(userAgent)
                ? "Safari"
                : "Browser";
    return `${system} · ${browser}`;
}
