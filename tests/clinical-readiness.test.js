import { describe, it, expect } from "vitest";
import { assessClinicalReadiness } from "../js/clinical-readiness.js";
import { EARS, TEST_FREQUENCIES_HZ } from "../js/audiology-core.js";

function validEvidence() {
  return {
    calibration: {
      status: "valid",
      certificateId: "CERT-TEST-001",
      deviceModel: "Device model",
      transducerModel: "Transducer model",
      transducerSerial: "SERIAL-001",
      calibratedAt: "2026-01-01T00:00:00.000Z",
      validUntil: "2099-01-01T00:00:00.000Z",
      laboratory: "Laboratory",
      referenceStandard: "Documented reference standard",
      points: EARS.flatMap(ear => TEST_FREQUENCIES_HZ.map(frequencyHz => ({
        ear, frequencyHz, measuredDbSPL: 60, correctionDb: 0
      })))
    },
    clinicalValidation: {
      status: "approved", protocolId: "PROTO-001",
      referenceAudiometerId: "AUD-REF-001",
      approvedBy: "Audiology review board",
      approvedAt: "2026-01-01T00:00:00.000Z"
    },
    ambientNoise: {
      status: "accepted", instrumentId: "SOUND-METER-001",
      protocolId: "NOISE-PROTO-001",
      measuredAt: "2026-01-01T00:00:00.000Z"
    },
    algorithm: {
      status: "validated", version: "1.0.0",
      validationReportId: "VALIDATION-001"
    }
  };
}

describe("puerta de seguridad clínica", () => {
  it("bloquea el estado clínico por defecto", () => {
    const result = assessClinicalReadiness();
    expect(result.eligibleForClinicalThresholds).toBe(false);
    expect(result.blockers.length).toBeGreaterThan(0);
  });

  it("solo pasa si toda la evidencia estructural está completa", () => {
    const result = assessClinicalReadiness(validEvidence());
    expect(result.eligibleForClinicalThresholds).toBe(true);
    expect(result.blockers).toEqual([]);
  });

  it("detecta cada punto de calibración ausente", () => {
    const evidence = validEvidence();
    evidence.calibration.points = evidence.calibration.points.filter(
      p => !(p.ear === "right" && p.frequencyHz === 8000)
    );
    const result = assessClinicalReadiness(evidence);
    expect(result.eligibleForClinicalThresholds).toBe(false);
    expect(result.blockers.some(b =>
      b.code === "CAL_POINT_MISSING" && b.message.includes("8000")
    )).toBe(true);
  });

  it("rechaza certificados vencidos", () => {
    const evidence = validEvidence();
    evidence.calibration.validUntil = "2000-01-01T00:00:00.000Z";
    const result = assessClinicalReadiness(evidence);
    expect(result.blockers.some(b => b.code === "CAL_EXPIRED")).toBe(true);
  });

  it("no permite compensar falta de validación del algoritmo", () => {
    const evidence = validEvidence();
    evidence.algorithm.status = "experimental";
    const result = assessClinicalReadiness(evidence);
    expect(result.eligibleForClinicalThresholds).toBe(false);
    expect(result.blockers.some(b => b.code === "ALGORITHM_NOT_VALIDATED")).toBe(true);
  });
});
