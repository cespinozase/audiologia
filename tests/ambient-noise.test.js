import { describe, it, expect } from "vitest";
import { calculateRmsDbfs, classifyAmbientNoiseDbfs, AMBIENT_NOISE_CONFIG } from "../js/ambient-noise.js";

describe("ambient-noise", () => {
  it("devuelve el piso dBFS ante silencio o buffer vacío", () => {
    expect(calculateRmsDbfs([])).toBe(AMBIENT_NOISE_CONFIG.minDbfs);
    expect(calculateRmsDbfs(new Float32Array(256))).toBe(AMBIENT_NOISE_CONFIG.minDbfs);
  });

  it("calcula dBFS relativo para una señal senoidal conocida", () => {
    const samples = new Float32Array(1000).fill(0.1);
    expect(calculateRmsDbfs(samples)).toBe(-20);
  });

  it("clasifica ruido aceptable, moderado y elevado sin afirmar dB SPL", () => {
    const low = classifyAmbientNoiseDbfs(-60);
    expect(low.level).toBe("acceptable");
    expect(low.isCalibratedSpl).toBe(false);
    expect(low.unit).toBe("dBFS_relative");

    const mid = classifyAmbientNoiseDbfs(-44);
    expect(mid.level).toBe("caution");

    const high = classifyAmbientNoiseDbfs(-30);
    expect(high.level).toBe("high");
    expect(high.isCalibratedSpl).toBe(false);
  });
});
