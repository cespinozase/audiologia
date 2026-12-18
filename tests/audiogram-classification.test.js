import { describe, it, expect } from "vitest";
import { HEARING_DEGREES, classifyThresholdDbHL } from "../js/audiogram-classification.js";

describe("clasificación descriptiva por frecuencia (Clark/ASHA)", () => {
  it("define siete categorías ordenadas", () => {
    expect(HEARING_DEGREES.map(x => x.key)).toEqual([
      "normal", "slight", "mild", "moderate", "moderately_severe", "severe", "profound"
    ]);
  });
  it.each([
    [-10, "normal"], [15, "normal"], [16, "slight"], [25, "slight"],
    [26, "mild"], [40, "mild"], [41, "moderate"], [55, "moderate"],
    [56, "moderately_severe"], [70, "moderately_severe"], [71, "severe"],
    [90, "severe"], [91, "profound"], [120, "profound"]
  ])("clasifica %s dB HL como %s", (value, expected) => {
    expect(classifyThresholdDbHL(value)).toBe(expected);
  });
  it("no clasifica valores ausentes o fuera del rango representado", () => {
    expect(classifyThresholdDbHL(null)).toBeNull();
    expect(classifyThresholdDbHL(NaN)).toBeNull();
    expect(classifyThresholdDbHL(-11)).toBeNull();
    expect(classifyThresholdDbHL(121)).toBeNull();
  });
});
