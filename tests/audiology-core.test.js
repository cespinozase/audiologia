import { describe, it, expect } from "vitest";
import {
  TEST_FREQUENCIES_HZ, EXTENDED_FREQUENCIES_HZ, EARS, EXPLORATORY_STIMULUS, calculateExploratoryGain, calculateExploratoryFadeDurationMs, createSession, recordResponse, completeSession
} from "../js/audiology-core.js";

describe("núcleo de dominio audiológico", () => {
  it("define la secuencia OD seguida de OI", () => {
    expect(EARS).toEqual(["right", "left"]);
  });

  it("define ocho frecuencias de prueba", () => {
    expect(TEST_FREQUENCIES_HZ).toEqual([250, 500, 1000, 2000, 3000, 4000, 6000, 8000]);
  });

  it("crea una sesión no calibrada y sin datos obligatorios", () => {
    const session = createSession();
    expect(session.status).toBe("in_progress");
    expect(session.calibration.status).toBe("not_calibrated");
    expect(session.participant.name).toBe("");
    expect(session.participant.age).toBeNull();
  });

  it("acepta edades entre 1 y 120 y descarta valores fuera del rango", () => {
    expect(createSession({ age: 1 }).participant.age).toBe(1);
    expect(createSession({ age: 120 }).participant.age).toBe(120);
    expect(createSession({ age: 121 }).participant.age).toBeNull();
    expect(createSession({ age: 0 }).participant.age).toBeNull();
  });

  it("registra respuestas exploratorias por oído y frecuencia", () => {
    const session = createSession();
    const result = recordResponse(session, {
      ear: "left", frequencyHz: 1000, response: "heard"
    });
    expect(result.interpretation).toBe("exploratory_only");
    expect(session.responses).toHaveLength(1);
  });


  it("calcula la disminución progresiva de ganancia digital", () => {
    const initial = calculateExploratoryGain(0);
    const afterOneSecond = calculateExploratoryGain(1000);
    const floor = calculateExploratoryGain(100000);
    expect(initial).toBe(EXPLORATORY_STIMULUS.startGain);
    expect(afterOneSecond).toBeLessThan(initial);
    expect(floor).toBe(EXPLORATORY_STIMULUS.floorGain);
  });

  it("calcula el tiempo necesario para alcanzar el piso digital", () => {
    const durationMs = calculateExploratoryFadeDurationMs();
    expect(durationMs).toBeGreaterThan(3750);
    expect(durationMs).toBeLessThan(3800);
    expect(calculateExploratoryGain(durationMs)).toBeCloseTo(EXPLORATORY_STIMULUS.floorGain, 15);
  });

  it("guarda el nivel digital al soltar sin convertirlo a dB HL", () => {
    const session = createSession();
    const result = recordResponse(session, {
      ear: "right", frequencyHz: 500, response: "heard", digitalGainAtRelease: 0.004
    });
    expect(result.digitalGainAtRelease).toBe(0.004);
    expect(result.interpretation).toBe("exploratory_only");
  });

  it("conserva el inicio y el final del intervalo perceptual", () => {
    const session = createSession();
    const result = recordResponse(session, { ear: "right", frequencyHz: 250, response: "heard", responseDetail: "perception_interval_recorded", perceptionOnsetMs: 420, digitalGainAtPerception: 0.012, latencyMs: 2100, digitalGainAtRelease: 0.0015, stimulusStartedAt: "2026-12-18T20:00:00.000Z", perceptionOnsetAt: "2026-12-18T20:00:00.420Z", stimulusEndedAt: "2026-12-18T20:00:02.100Z" });
    expect(result.response).toBe("heard");
    expect(result.perceptionOnsetMs).toBe(420);
    expect(result.digitalGainAtPerception).toBe(0.012);
    expect(result.digitalGainAtRelease).toBe(0.0015);
    expect(result.stimulusStartedAt).toBe("2026-12-18T20:00:00.000Z");
    expect(result.perceptionOnsetAt).toBe("2026-12-18T20:00:00.420Z");
    expect(result.stimulusEndedAt).toBe("2026-12-18T20:00:02.100Z");
    expect(result.interpretation).toBe("exploratory_only");
  });

  it("impide duplicar una frecuencia en el mismo oído", () => {
    const session = createSession();
    recordResponse(session, { ear: "right", frequencyHz: 250, response: "heard" });
    expect(() => recordResponse(session, {
      ear: "right", frequencyHz: 250, response: "not_heard"
    })).toThrow();
  });

  it("rechaza frecuencias fuera de protocolo", () => {
    const session = createSession();
    expect(() => recordResponse(session, {
      ear: "left", frequencyHz: 750, response: "heard"
    })).toThrow();
  });

  it("impide cerrar una sesión incompleta", () => {
    expect(() => completeSession(createSession())).toThrow();
  });

  it("cierra correctamente la modalidad completa con 22 puntos", () => {
    const session = createSession({ modality: "pure_tone_complete" });
    for (const ear of EARS) {
      for (const frequencyHz of EXTENDED_FREQUENCIES_HZ) {
        recordResponse(session, { ear, frequencyHz, response: "heard", latencyMs: 1000, digitalGainAtRelease: 0.003 });
      }
    }
    expect(session.responses).toHaveLength(22);
    expect(completeSession(session).status).toBe("completed");
  });

  it("impide registrar respuestas tras cerrar la sesión", () => {
    const session = createSession();
    for (const ear of EARS) {
      for (const frequencyHz of TEST_FREQUENCIES_HZ) {
        recordResponse(session, {
          ear, frequencyHz, response: "heard",
          latencyMs: 1000, digitalGainAtRelease: 0.003
        });
      }
    }
    completeSession(session);
    expect(() => recordResponse(session, {
      ear: "right", frequencyHz: 500, response: "not_heard"
    })).toThrow();
  });
});
