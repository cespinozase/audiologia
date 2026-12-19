import { getResponseRelativeLevel, modalityLabel } from "./report-builder.js";

const CODE_SYSTEM = "https://cespinozase.github.io/audiologia/codes";
const UNIT_SYSTEM = "https://cespinozase.github.io/audiologia/units";

function makeId() {
  return globalThis.crypto?.randomUUID?.() || `audiologia-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

/**
 * Exporta un Bundle FHIR R4 de carácter exploratorio.
 * No exporta nombre, fecha de nacimiento, identificadores personales ni dB HL.
 * Los códigos son locales y no pretenden sustituir LOINC ni perfiles del receptor.
 */
export function buildExploratoryFhirBundle(session) {
  if (!session || typeof session !== "object" || !Array.isArray(session.responses)) {
    throw new Error("No existe una sesión válida para exportar.");
  }

  const bundleId = makeId();
  const patientId = makeId();
  const reportId = makeId();
  const completed = session.status === "completed";
  const status = completed ? "final" : "preliminary";
  const effective = session.completedAt || session.createdAt || new Date().toISOString();
  const patient = {
    resourceType: "Patient",
    id: patientId,
    active: true
  };

  const observations = session.responses.map((entry) => {
    const id = makeId();
    const earLabel = entry.ear === "right" ? "OD" : entry.ear === "left" ? "OI" : "Oído no especificado";
    const relativeLevel = getResponseRelativeLevel(entry);
    const observation = {
      resourceType: "Observation",
      id,
      status: entry.response === "invalid" ? "cancelled" : status,
      category: [{
        coding: [{
          system: "http://terminology.hl7.org/CodeSystem/observation-category",
          code: "survey",
          display: "Survey"
        }]
      }],
      code: {
        coding: [{
          system: CODE_SYSTEM,
          code: `EXPLORATORY-TONE-${entry.ear || "unknown"}-${Number(entry.frequencyHz) || "unknown"}HZ`,
          display: `Exploratory tone response · ${earLabel} · ${Number(entry.frequencyHz) || "unknown"} Hz`
        }],
        text: `Respuesta tonal exploratoria: ${earLabel}, ${Number(entry.frequencyHz) || "unknown"} Hz`
      },
      subject: { reference: `Patient/${patientId}` },
      effectiveDateTime: entry.recordedAt || effective,
      interpretation: [{
        text: "Exploratory-only observation; not a clinical hearing threshold."
      }]
    };

    if (relativeLevel !== null && Number.isFinite(relativeLevel)) {
      observation.valueQuantity = {
        value: relativeLevel,
        unit: "relative digital level (0–100)",
        system: UNIT_SYSTEM,
        code: "REL-LEVEL"
      };
    } else {
      observation.dataAbsentReason = {
        coding: [{
          system: "http://terminology.hl7.org/CodeSystem/data-absent-reason",
          code: "unknown",
          display: "Unknown"
        }]
      };
    }

    observation.note = [{
      text: `Respuesta registrada: ${entry.response || "sin clasificar"}. El nivel digital relativo no equivale a dB SPL ni dB HL.`
    }];
    return observation;
  });

  const report = {
    resourceType: "DiagnosticReport",
    id: reportId,
    status,
    category: [{
      coding: [{
        system: "http://terminology.hl7.org/CodeSystem/v2-0074",
        code: "OTH",
        display: "Other"
      }]
    }],
    code: {
      coding: [{
        system: CODE_SYSTEM,
        code: "AUDIO-EXPLORATORY-REPORT",
        display: "Exploratory digital hearing assessment"
      }],
      text: modalityLabel(session.modality)
    },
    subject: { reference: `Patient/${patientId}` },
    effectiveDateTime: effective,
    issued: new Date().toISOString(),
    result: observations.map((item) => ({ reference: `Observation/${item.id}` })),
    conclusion: "Evaluación auditiva exploratoria basada en niveles digitales relativos. No calibrada electroacústicamente; no expresa dB HL y no constituye diagnóstico clínico.",
    note: [{
      text: "Exportación FHIR R4 preliminar de AUDIOLOGÍA. Códigos y unidades locales; validar perfiles, terminologías y requisitos del sistema receptor antes de integración clínica."
    }]
  };

  return {
    resourceType: "Bundle",
    id: bundleId,
    type: "collection",
    timestamp: new Date().toISOString(),
    entry: [
      { fullUrl: `urn:uuid:${patientId}`, resource: patient },
      { fullUrl: `urn:uuid:${reportId}`, resource: report },
      ...observations.map((resource) => ({
        fullUrl: `urn:uuid:${resource.id}`,
        resource
      }))
    ]
  };
}
