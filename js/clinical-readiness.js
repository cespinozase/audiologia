import { TEST_FREQUENCIES_HZ, EARS } from "./audiology-core.js";

/**
 * Puerta de seguridad estructural para cualquier futura función clínica.
 * No calibra hardware ni valida clínicamente un algoritmo: solo comprueba
 * que exista evidencia documentada suficiente para revisión humana.
 */
export function assessClinicalReadiness({
  calibration,
  clinicalValidation,
  ambientNoise,
  algorithm
} = {}) {
  const blockers = [];
  const add = (code, message) => blockers.push({ code, message });

  if (!calibration || calibration.status !== "valid") {
    add("CALIBRATION_NOT_VALID", "No existe un certificado de calibración vigente y validado.");
  } else {
    if (!nonEmpty(calibration.certificateId)) add("CAL_CERTIFICATE_ID_MISSING", "Falta el identificador del certificado.");
    if (!nonEmpty(calibration.deviceModel)) add("CAL_DEVICE_MISSING", "Falta identificar el modelo del dispositivo.");
    if (!nonEmpty(calibration.transducerModel) || !nonEmpty(calibration.transducerSerial)) {
      add("CAL_TRANSDUCER_MISSING", "Falta identificar modelo y número de serie del transductor.");
    }
    if (!validDate(calibration.calibratedAt) || !validDate(calibration.validUntil)) {
      add("CAL_DATES_INVALID", "Las fechas de calibración o vigencia no son válidas.");
    } else if (Date.parse(calibration.validUntil) < Date.now()) {
      add("CAL_EXPIRED", "El certificado de calibración está vencido.");
    }
    if (!nonEmpty(calibration.laboratory) || !nonEmpty(calibration.referenceStandard)) {
      add("CAL_TRACEABILITY_MISSING", "Falta laboratorio o norma/referencia de calibración.");
    }
    const points = Array.isArray(calibration.points) ? calibration.points : [];
    for (const ear of EARS) {
      for (const frequencyHz of TEST_FREQUENCIES_HZ) {
        const found = points.find(p =>
          p?.ear === ear &&
          Number(p?.frequencyHz) === frequencyHz &&
          Number.isFinite(p?.measuredDbSPL) &&
          Number.isFinite(p?.correctionDb)
        );
        if (!found) {
          add("CAL_POINT_MISSING", `Falta el punto de calibración ${ear} · ${frequencyHz} Hz.`);
        }
      }
    }
  }

  if (!clinicalValidation || clinicalValidation.status !== "approved" ||
      !nonEmpty(clinicalValidation.protocolId) ||
      !nonEmpty(clinicalValidation.referenceAudiometerId) ||
      !nonEmpty(clinicalValidation.approvedBy) ||
      !validDate(clinicalValidation.approvedAt)) {
    add("CLINICAL_VALIDATION_MISSING", "El protocolo/algoritmo no tiene validación clínica documentada y aprobada.");
  }

  if (!ambientNoise || ambientNoise.status !== "accepted" ||
      !nonEmpty(ambientNoise.instrumentId) ||
      !nonEmpty(ambientNoise.protocolId) ||
      !validDate(ambientNoise.measuredAt)) {
    add("AMBIENT_NOISE_NOT_VALIDATED", "Falta una medición ambiental aceptada con instrumento y protocolo identificados.");
  }

  if (!algorithm || algorithm.status !== "validated" ||
      !nonEmpty(algorithm.version) ||
      !nonEmpty(algorithm.validationReportId)) {
    add("ALGORITHM_NOT_VALIDATED", "El algoritmo de umbral no está validado o no tiene informe trazable.");
  }

  return Object.freeze({
    eligibleForClinicalThresholds: blockers.length === 0,
    blockers: Object.freeze(blockers),
    assessedAt: new Date().toISOString(),
    note: "Esta evaluación estructural no sustituye la revisión de certificados, mediciones, normas ni aprobación profesional."
  });
}

function nonEmpty(value) {
  return typeof value === "string" && value.trim().length > 0;
}
function validDate(value) {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}
