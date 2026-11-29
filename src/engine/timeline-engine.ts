export type Levers = {
  energy: number;
  forest: number;
  pollution: number;
  conservation: number;
};

export const SCENARIO_A: Levers = {
  energy: 18,
  forest: 12,
  pollution: 15,
  conservation: 10,
};

export const SCENARIO_B_START: Levers = {
  energy: 62,
  forest: 55,
  pollution: 58,
  conservation: 60,
};

function clamp(value: number) {
  return Math.min(100, Math.max(0, Math.round(value)));
}

export function illustrativePressure(levers: Levers) {
  const energy = clamp(levers.energy);
  const forest = clamp(levers.forest);
  const pollution = clamp(levers.pollution);
  const conservation = clamp(levers.conservation);
  const relief = energy * 0.35 + forest * 0.25 + pollution * 0.25 + conservation * 0.15;
  const pressure = clamp(100 - relief);
  return {
    pressure,
    relief: clamp(relief),
    energy,
    forest,
    pollution,
    conservation,
    label: "Illustrative pressure index",
    disclaimer:
      "This index only restates the four settings. It is not a climate model, a carbon budget, a biodiversity projection, or a prediction of any year.",
  };
}

export function pressureDelta(a: Levers, b: Levers) {
  const left = illustrativePressure(a);
  const right = illustrativePressure(b);
  return {
    left,
    right,
    difference: right.pressure - left.pressure,
  };
}
