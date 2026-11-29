export type PlanetMarker = {
  id: string;
  name: string;
  lat: number;
  lon: number;
  evidenceId: string;
  tone: "warning" | "observe";
  note: string;
};

export const planetMarkers: PlanetMarker[] = [
  {
    id: "amazon",
    name: "Amazon Basin",
    lat: -3,
    lon: -62,
    evidenceId: "ev-forest",
    tone: "warning",
    note: "Approximate centre of a known forest region, for orientation only. Not a sampling station.",
  },
  {
    id: "congo",
    name: "Congo Basin",
    lat: 0,
    lon: 23,
    evidenceId: "ev-forest",
    tone: "warning",
    note: "Approximate regional focus. Not a measured coordinate from this case file.",
  },
  {
    id: "reef",
    name: "Great Barrier Reef",
    lat: -18,
    lon: 147,
    evidenceId: "ev-ocean-heat",
    tone: "warning",
    note: "Approximate regional focus for a reef system discussed in climate assessments. Not a sensor location.",
  },
  {
    id: "arctic",
    name: "Arctic Ocean",
    lat: 78,
    lon: 0,
    evidenceId: "ev-climate",
    tone: "observe",
    note: "Schematic polar position. The Arctic is a region, not a single point in this record.",
  },
];
