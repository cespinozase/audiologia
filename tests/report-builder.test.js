import { describe, it, expect } from "vitest";
import { createSession, recordResponse, recordSessionIncident, VALIDITY_STATES } from "../js/audiology-core.js";
import {
  buildExploratoryAudiogramSvg,
  buildJsonExportPayload,
  buildPrintableReportHtml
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
    expect(html).toContain("NO es una audiometría clínica");
    expect(html).toContain("Ruido elevado de prueba");

    const jsonPayload = buildJsonExportPayload(session);
    expect(jsonPayload.validityState).toBe("exploratory");
    expect(jsonPayload.quality.expectedResponses).toBe(16);
  });
});
