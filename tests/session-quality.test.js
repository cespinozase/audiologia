import { describe, it, expect } from "vitest";
import { createSession, recordResponse, completeSession, EARS, TEST_FREQUENCIES_HZ, EXTENDED_FREQUENCIES_HZ } from "../js/audiology-core.js";
import { assessSessionQuality } from "../js/session-quality.js";

function completeExploratorySession() {
  const session = createSession();
  for (const ear of EARS) {
    for (const frequencyHz of TEST_FREQUENCIES_HZ) {
      recordResponse(session, {
        ear, frequencyHz, response: "heard",
        latencyMs: 1200, digitalGainAtRelease: 0.003
      });
    }
  }
  return completeSession(session);
}

describe("control de calidad del registro exploratorio", () => {
  it("informa sesión completa con 16 puntos únicos", () => {
    const result = assessSessionQuality(completeExploratorySession());
    expect(result.status).toBe("complete");
    expect(result.expectedResponses).toBe(16);
    expect(result.recordedResponses).toBe(16);
    expect(result.missingPoints).toHaveLength(0);
    expect(result.duplicatePoints).toHaveLength(0);
  });

  it("valida modalidad completa con 22 puntos y 11 frecuencias por oído", () => {
    const session = createSession({ modality: "pure_tone_complete" });
    for (const ear of EARS) {
      for (const frequencyHz of EXTENDED_FREQUENCIES_HZ) {
        recordResponse(session, { ear, frequencyHz, response: "heard", latencyMs: 1000, digitalGainAtRelease: 0.003 });
      }
    }
    completeSession(session);
    const result = assessSessionQuality(session);
    expect(result.status).toBe("complete");
    expect(result.expectedResponses).toBe(22);
    expect(result.recordedResponses).toBe(22);
    expect(result.missingPoints).toHaveLength(0);
  });

  it("identifica puntos faltantes", () => {
    const session = createSession();
    recordResponse(session, {
      ear: "right", frequencyHz: 250, response: "heard",
      latencyMs: 800, digitalGainAtRelease: 0.002
    });
    const result = assessSessionQuality(session);
    expect(result.status).toBe("incomplete");
    expect(result.missingPoints).toHaveLength(15);
  });

  it("marca duplicados para revisión", () => {
    const session = createSession();
    recordResponse(session, {
      ear: "right", frequencyHz: 250, response: "heard",
      latencyMs: 800, digitalGainAtRelease: 0.002
    });
    // Simula corrupción externa del JSON para verificar el detector de duplicados.
    session.responses.push({
      ...session.responses[0], id: "duplicate-test", response: "not_heard"
    });
    const result = assessSessionQuality(session);
    expect(result.status).toBe("review_required");
    expect(result.duplicatePoints).toEqual([{ ear: "right", frequencyHz: 250, count: 2 }]);
  });

  it("advierte metadatos ausentes sin convertirlos en resultados clínicos", () => {
    const session = createSession();
    recordResponse(session, { ear: "right", frequencyHz: 250, response: "heard" });
    const result = assessSessionQuality(session);
    expect(result.metadataWarnings.length).toBe(2);
    expect(result.status).toBe("review_required");
    expect(result.note).toContain("no constituye");
  });

  it("no marca como completa una sesión no cerrada", () => {
    const session = completeExploratorySession();
    session.status = "in_progress";
    expect(assessSessionQuality(session).status).toBe("incomplete");
  });
});
