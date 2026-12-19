import { describe, expect, it, vi } from "vitest";
import identifyFixture from "./__fixtures__/plantnet-identify-pothos.json";
import speciesFixture from "./__fixtures__/plantnet-species-epipremnum.json";
import { createPlantNetIdentifier } from "./plantnet";
import { SpeciesIdentifierError } from "./species-identifier";

function fakeFetch(status: number, body: unknown) {
  return vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status }));
}

const photo = new Blob([new Uint8Array([0xff, 0xd8, 0xff])], { type: "image/jpeg" });

describe("Pl@ntNet identify", () => {
  it("maps a recorded response to ranked Species candidates", async () => {
    const identifier = createPlantNetIdentifier({ apiKey: "k", fetch: fakeFetch(200, identifyFixture) });
    const candidates = await identifier.identify(photo);

    expect(candidates.map((c) => c.scientificName)).toEqual(["Epipremnum pinnatum", "Epipremnum aureum"]);
    expect(candidates[0]).toMatchObject({
      authorship: "(L.) Engl.",
      commonNames: expect.arrayContaining(["Pothos"]),
      gbifId: "2868272",
      powoId: "87046-1",
    });
    expect(candidates[0].confidence).toBeCloseTo(0.83469);
  });

  it("sends the photo to the identify endpoint with the API key", async () => {
    const fetchImpl = fakeFetch(200, identifyFixture);
    await createPlantNetIdentifier({ apiKey: "secret", fetch: fetchImpl }).identify(photo);

    const [url, init] = fetchImpl.mock.calls[0];
    const parsed = new URL(String(url));
    expect(parsed.pathname).toBe("/v2/identify/all");
    expect(parsed.searchParams.get("api-key")).toBe("secret");
    expect(init?.method).toBe("POST");
    expect((init?.body as FormData).get("images")).toBeInstanceOf(Blob);
  });

  it("returns no candidates when Pl@ntNet finds no plant", async () => {
    const identifier = createPlantNetIdentifier({
      apiKey: "k",
      fetch: fakeFetch(404, { statusCode: 404, error: "Not Found", message: "Species not found" }),
    });
    expect(await identifier.identify(photo)).toEqual([]);
  });

  it("raises a typed error on other failures", async () => {
    const identifier = createPlantNetIdentifier({ apiKey: "k", fetch: fakeFetch(429, { message: "Too many" }) });
    await expect(identifier.identify(photo)).rejects.toBeInstanceOf(SpeciesIdentifierError);
  });
});

describe("Pl@ntNet species search", () => {
  it("maps a recorded response to candidates without confidence", async () => {
    const identifier = createPlantNetIdentifier({ apiKey: "k", fetch: fakeFetch(200, speciesFixture) });
    const results = await identifier.search("Epipremnum");

    expect(results.map((r) => r.scientificName)).toContain("Epipremnum aureum");
    expect(results.every((r) => r.confidence === null)).toBe(true);
  });

  it("skips the call for queries shorter than two characters", async () => {
    const fetchImpl = fakeFetch(200, []);
    expect(await createPlantNetIdentifier({ apiKey: "k", fetch: fetchImpl }).search(" e ")).toEqual([]);
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});
