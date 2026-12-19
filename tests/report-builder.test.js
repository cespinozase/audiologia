import { describe, it, expect } from "vitest";
import { createSession, recordResponse, recordSessionIncident, VALIDITY_STATES } from "../js/audiology-core.js";
import {
  buildExploratoryAudiogramSvg,
  buildJsonExportPayload,
  buildPrintableReportHtml,
  buildComparativeReportHtml,
  computeExploratoryFourFreqAverage
} from "../js/report-builder.js";

describe("report-builder", () => {
  it("expone los cuatro estados de validez separados", () => {
    expect(VALIDITY_STATES).toEqual([
      "demo",
      "exploratory",
      "calibrated_pending_validation",
      "clinically_validated"
    ]);
  });

  it("dibuja solo puntos reales sin inventar faltantes ni usar dB HL", () => {
    const session = createSession();
    recordResponse(session, {
      ear: "right",
      frequencyHz: 1000,
      response: "heard",
      responseDetail: "perception_interval_recorded",
      latencyMs: 900,
      digitalGainAtPerception: 0.01,
      digitalGainAtRelease: 0.003
    });
    const svg = buildExploratoryAudiogramSvg(session);
    expect(svg).toContain("<circle");
    expect(svg).not.toContain("class=\"clinical-band\"");
    expect(svg).toContain("NO equivale a dB HL");
    // Solo se registró 1 punto en OD (círculo) y 0 en OI (sin cruces extra)
    const circleMatches = svg.match(/<circle /g) || [];
    expect(circleMatches.length).toBe(1);
  });

  it("distingue respuestas variables de ausencia de respuesta", () => {
    const session = createSession({ modality: "simplified_quick" });
    recordResponse(session, { ear: "right", frequencyHz: 1000, response: "invalid", responseDetail: "variable_responses", relativeLevel: null });
    const svg = buildExploratoryAudiogramSvg(session);
    const html = buildPrintableReportHtml(session);
    expect(svg).not.toContain(">NR</text>");
    expect(html).toContain("Respuestas variables: no se confirmó un umbral reproducible");
  });

  it("genera informe imprimible escapando HTML e incluyendo incidencias", () => {
    const session = createSession({ participantName: "<script>alert(1)</script>" });
    recordSessionIncident(session, {
      type: "ambient_noise_high",
      message: "Ruido elevado de prueba",
      ear: "right",
      frequencyHz: 1000
    });
    const html = buildPrintableReportHtml(session);
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).toContain("No es una audiometría clínica");
    expect(html).toContain("Ruido elevado de prueba");

    const jsonPayload = buildJsonExportPayload(session);
    expect(jsonPayload.validityState).toBe("exploratory");
    expect(jsonPayload.quality.expectedResponses).toBe(16);
  });

  it("genera informe comparativo con ambas modalidades y promedio 500–4k Hz", () => {
    const sComp = createSession({ modality: "pure_tone_complete" });
    const sQuick = createSession({ modality: "simplified_quick" });
    recordResponse(sComp, { ear: "right", frequencyHz: 1000, response: "heard", relativeLevel: 25 });
    recordResponse(sQuick, { ear: "left", frequencyHz: 1000, response: "heard", relativeLevel: 30 });
    expect(computeExploratoryFourFreqAverage(sComp, "right")).toBe(25);
    expect(computeExploratoryFourFreqAverage(sQuick, "left")).toBe(30);
    const compHtml = buildComparativeReportHtml(sComp, sQuick);
    expect(compHtml).toContain("1. Audiometría A");
    expect(compHtml).toContain("2. Audiometría B");
  });
  it("identifica el perfil de referencia aplicado en el informe individual", () => {
    const session = createSession({ modality: "simplified_quick" });
    session.calibration = {
      status: "experimental_reference",
      reference: {
        calibratedBy: "self_reference",
        modelName: "Auricular de prueba",
        volumeNote: "45%"
      }
    };
    const html = buildPrintableReportHtml(session);
    expect(html).toContain("referencia personal");
    expect(html).toContain("Auricular de prueba");
    expect(html).toContain("45%");
  });

});
