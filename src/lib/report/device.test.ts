import { describe, expect, it } from "vitest";
import { deviceName } from "./device";

describe("deviceName", () => {
    it("names the phone and its browser", () => {
        expect(
            deviceName(
                "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605 Version/18.0 Safari/604",
            ),
        ).toBe("iPhone · Safari");
        expect(
            deviceName("Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537 Chrome/130 Mobile Safari/537"),
        ).toBe("Android · Chrome");
        expect(deviceName("")).toBe("Sonstiges · Browser");
    });
});
