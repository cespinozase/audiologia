import { describe, it, expect } from "vitest";
import { relativeLevelToGain, gainToRelativeLevel, AUDIO_LIMITS } from "../js/audio-engine.js";

describe("audio-engine", () => {
  it("mapea niveles relativos 0..100 dentro de límites audibles y seguros", () => {
    expect(relativeLevelToGain(0)).toBeCloseTo(AUDIO_LIMITS.minGain, 6);
    expect(relativeLevelToGain(100)).toBeCloseTo(AUDIO_LIMITS.maxGain, 6);
    expect(relativeLevelToGain(50)).toBeGreaterThan(AUDIO_LIMITS.minGain);
    expect(relativeLevelToGain(50)).toBeLessThan(AUDIO_LIMITS.maxGain);
  });

  it("limita niveles fuera de rango para proteger la audición", () => {
    expect(relativeLevelToGain(-50)).toBeCloseTo(AUDIO_LIMITS.minGain, 6);
    expect(relativeLevelToGain(999)).toBeCloseTo(AUDIO_LIMITS.maxGain, 6);
  });

  it("invierte consistentemente ganancia -> nivel relativo", () => {
    for (const level of [0, 25, 50, 75, 100]) {
      const g = relativeLevelToGain(level);
      expect(gainToRelativeLevel(g)).toBe(level);
    }
  });
});
