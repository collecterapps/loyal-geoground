import { describe, expect, it } from "vitest";
import { surveyGeoJSON, surveyKML, surveyRing } from "./map-export";

const data = { lat: 13.21, lon: 44.29, radiusKm: 5, name: 'Survey <A> & "B"', points: [{ lat: 13.22, lon: 44.30, label: "Candidate & target", score: 0.8 }] };
describe("map exports", () => {
  it("exports survey and candidate geometries in GeoJSON coordinate order", () => {
    const features = surveyGeoJSON(data).features;
    expect(features).toHaveLength(2);
    expect(features[1]?.geometry.coordinates).toEqual([44.30, 13.22]);
  });
  it("exports a closed 5 km survey boundary", () => {
    const ring = surveyRing(0, 0, 5);
    expect(ring).toHaveLength(65);
    expect(ring[0]).toEqual(ring[64]);
    expect((ring[0]?.[1] ?? 0) * Math.PI / 180 * 6371.0088).toBeCloseTo(5, 6);
  });
  it("escapes names and preserves the rotated KML view", () => {
    const kml = surveyKML(data, { lat: 13.21, lon: 44.29, bearing: 90, pitch: 60, range: 10000 });
    expect(kml).toContain("Survey &lt;A&gt; &amp; &quot;B&quot;");
    expect(kml).toContain("Candidate &amp; target");
    expect(kml).toContain("<heading>90</heading><tilt>60</tilt>");
  });
});