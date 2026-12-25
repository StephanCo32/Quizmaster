import { describe, expect, it } from "vitest";
import { hostReturnPath } from "./return-path";

describe("where a sign-in leads", () => {
    it.each(["/host", "/host/duell", "/host/parties/abc?tab=1"])("keeps %j", (path) =>
        expect(hostReturnPath(path)).toBe(path),
    );

    it.each([
        null,
        undefined,
        "",
        "host",
        "https://evil.example/host",
        "//evil.example",
        "/\\evil.example",
        "/play/ABC",
        "javascript:alert(1)",
    ])("falls back to the dashboard for %j", (path) => expect(hostReturnPath(path)).toBe("/host"));
});
