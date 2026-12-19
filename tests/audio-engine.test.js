import { describe, it, expect } from "vitest";
import {
  dbfsToGain,
  gainToDbfs,
  relativeLevelToGain,
  gainToRelativeLevel,
  extractBekesyReferenceProfile,
  AUDIO_LIMITS
} from "../js/audio-engine.js";

describe("audio-engine", () => {
  it("convierte dBFS a ganancia lineal y garantiza silencio absoluto en el piso", () => {
    expect(dbfsToGain(-120)).toBe(0);
    expect(dbfsToGain(AUDIO_LIMITS.minDbfs)).toBe(0);
    expect(dbfsToGain(-20)).toBeCloseTo(0.1, 5);
    expect(gainToDbfs(0.1)).toBeCloseTo(-20, 1);
  });

  it("en nivel 0 entrega ganancia exactamente 0 (silencio absoluto, sin tic-tic) y 1:1 dB simétrico", () => {
    expect(relativeLevelToGain(0, { frequencyHz: 2000 })).toBe(0);
    const g20 = relativeLevelToGain(20, { frequencyHz: 1000 });
    const g25 = relativeLevelToGain(25, { frequencyHz: 1000 });
    // Diferencia exacta de 5.0 dB
    expect(gainToDbfs(g25) - gainToDbfs(g20)).toBeCloseTo(5.0, 4);
    expect(relativeLevelToGain(100, { frequencyHz: 1000 })).toBeCloseTo(dbfsToGain(AUDIO_LIMITS.maxDbfs), 5);
  });

  it("extrae perfil de referencia por frecuencia desde una traza Békésy con inversiones", () => {
    const trace = [
      { freq: 950, dbfs: -82, holding: false },
      { freq: 1000, dbfs: -76, holding: true },
      { freq: 1040, dbfs: -84, holding: false },
      { freq: 1080, dbfs: -78, holding: true }
    ];
    const profile = extractBekesyReferenceProfile(trace, [1000]);
    expect(profile[1000]).toBeGreaterThan(-85);
    expect(profile[1000]).toBeLessThan(-75);
  });

  it("invierte consistentemente ganancia -> nivel relativo en 1000 Hz", () => {
    for (const level of [10, 35, 65, 85]) {
      const g = relativeLevelToGain(level, { frequencyHz: 1000 });
      expect(gainToRelativeLevel(g, { frequencyHz: 1000 })).toBe(level);
    }
  });

  it("no aplica corrección por frecuencia a perfiles biológicos experimentales", () => {
    const profile = {
      isElectroacousticCalibration: false,
      referenceDbfsByFreq: { 250: -80, 1000: -105, 8000: -90 }
    };
    const levels = [250, 1000, 8000].map((frequencyHz) =>
      gainToDbfs(relativeLevelToGain(60, { frequencyHz, calibrationProfile: profile }))
    );
    expect(levels[0]).toBeCloseTo(levels[1], 5);
    expect(levels[1]).toBeCloseTo(levels[2], 5);
  });

  it("usa corrección por frecuencia solo si el perfil declara calibración electroacústica", () => {
    const profile = {
      isElectroacousticCalibration: true,
      referenceDbfsByFreq: { 250: -100, 1000: -110, 8000: -90 }
    };
    const low = gainToDbfs(relativeLevelToGain(50, { frequencyHz: 250, calibrationProfile: profile }));
    const mid = gainToDbfs(relativeLevelToGain(50, { frequencyHz: 1000, calibrationProfile: profile }));
    expect(low - mid).toBeCloseTo(10, 5);
  });
});
