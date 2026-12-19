import { describe, it, expect } from "vitest";
import { createSession, recordResponse, completeSession, TEST_FREQUENCIES_HZ, EXTENDED_FREQUENCIES_HZ, EARS } from "../js/audiology-core.js";
import {
  WHATSAPP_CONFIG,
  normalizeWhatsAppPhone,
  buildWhatsAppSummaryText,
  buildWhatsAppShareUrl
} from "../js/whatsapp-share.js";

function buildCompleteSession() {
  const session = createSession({ participantName: "Ana", age: 34 });
  for (const ear of EARS) {
    for (const freq of TEST_FREQUENCIES_HZ) {
      recordResponse(session, {
        ear,
        frequencyHz: freq,
        response: "heard",
        responseDetail: "perception_interval_recorded",
        latencyMs: 1200,
        perceptionOnsetMs: 300,
        digitalGainAtPerception: 0.012,
        digitalGainAtRelease: 0.002
      });
    }
  }
  completeSession(session);
  return session;
}

describe("whatsapp-share", () => {
  it("mantiene el número de destino vacío por defecto (no codificado)", () => {
    expect(WHATSAPP_CONFIG.destinationPhone).toBe("");
    expect(normalizeWhatsAppPhone("+51 999-888-777")).toBe("51999888777");
  });

  it("genera resumen con saltos de línea reales y aviso no clínico", () => {
    const session = buildCompleteSession();
    const text = buildWhatsAppSummaryText(session);
    expect(text).toContain("\nOÍDO DERECHO (OD):\n");
    expect(text).toContain("\nOÍDO IZQUIERDO (OI):\n");
    expect(text).not.toContain("\\n");
    expect(text).toContain("NO es audiometría clínica");
  });

  it("incluye las 11 frecuencias por oído en el resumen de la modalidad extendida", () => {
    const session = createSession({ modality: "pure_tone_complete" });
    for (const ear of EARS) {
      for (const frequencyHz of EXTENDED_FREQUENCIES_HZ) {
        recordResponse(session, {
          ear, frequencyHz, response: "heard",
          latencyMs: 1000, digitalGainAtRelease: 0.003
        });
      }
    }
    completeSession(session);
    const summary = buildWhatsAppSummaryText(session);
    expect(summary).toContain("- 125 Hz:");
    expect(summary).toContain("- 1500 Hz:");
    expect(summary).toContain("- 10000 Hz:");
    expect(summary.match(/- \\d+ Hz:/g)).toHaveLength(22);
  });

  it("construye URL wa.me sin número cuando no está configurado y con número cuando se provee", () => {
    const session = buildCompleteSession();
    const urlDefault = buildWhatsAppShareUrl(session);
    expect(urlDefault.startsWith("https://wa.me/?text=")).toBe(true);
    expect(urlDefault).toContain("%0A");
    expect(urlDefault).not.toContain("%5Cn");

    const urlConfigured = buildWhatsAppShareUrl(session, { destinationPhone: "+51 987 654 321" });
    expect(urlConfigured.startsWith("https://wa.me/51987654321?text=")).toBe(true);
  });
});
