import { describe, expect, it } from "vitest";
import { MockAiEngineProvider, MockSerpProvider } from "./index";

describe("mock providers", () => {
  it("return the same data for the same query", async () => {
    const serp = new MockSerpProvider();
    const q = { keyword: "crm", domain: "acme.com", country: "US", language: "en", device: "desktop" as const };
    expect(await serp.checkRank(q)).toEqual(await serp.checkRank(q));

    const ai = new MockAiEngineProvider([{ name: "Acme", domain: "acme.com" }, { name: "Globex", domain: "globex.com" }]);
    const a = await ai.ask({ engine: "gemini", prompt: "best crm", country: "US", run: 0 });
    const b = await ai.ask({ engine: "gemini", prompt: "best crm", country: "US", run: 0 });
    expect({ ...a, fetchedAt: "" }).toEqual({ ...b, fetchedAt: "" });
    expect(a.text.length).toBeGreaterThan(0);
  });
});
