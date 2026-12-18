import { describe, it, expect } from "vitest";
import {
  TEST_FREQUENCIES_HZ, EXPLORATORY_STIMULUS, calculateExploratoryGain, createSession, recordResponse, completeSession
} from "../js/audiology-core.js";

describe("núcleo de dominio audiológico", () => {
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

  it("registra respuestas exploratorias por oído y frecuencia", () => {
    const session = createSession();
    const result = recordResponse(session, {
      ear: "left", frequencyHz: 1000, response: "heard"
    });
    expect(result.interpretation).toBe("exploratory_only");
    expect(session.responses).toHaveLength(1);
  });

  it("rechaza frecuencias fuera de protocolo", () => {
    const session = createSession();
    expect(() => recordResponse(session, {
      ear: "left", frequencyHz: 750, response: "heard"
    })).toThrow();
  });

  it("impide registrar respuestas tras cerrar la sesión", () => {
    const session = completeSession(createSession());
    expect(() => recordResponse(session, {
      ear: "right", frequencyHz: 500, response: "not_heard"
    })).toThrow();
  });
});
