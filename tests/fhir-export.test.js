import { describe, it, expect } from "vitest";
import { createSession, recordResponse, completeSession } from "../js/audiology-core.js";
import { buildExploratoryFhirBundle } from "../js/fhir-export.js";

describe("FHIR R4 exploratory export", () => {
  it("creates a valid-shaped collection bundle with linked patient, report and observations", () => {
    const session = createSession({ participantName: "Do not export this name", age: 42 });
    recordResponse(session, {
      ear: "right", frequencyHz: 1000, response: "heard",
      relativeLevel: 37, responseDetail: "quick_heard"
    });
    completeSession(session);

    const bundle = buildExploratoryFhirBundle(session);
    expect(bundle.resourceType).toBe("Bundle");
    expect(bundle.type).toBe("collection");
    const patient = bundle.entry.find(x => x.resource.resourceType === "Patient").resource;
    const report = bundle.entry.find(x => x.resource.resourceType === "DiagnosticReport").resource;
    const observations = bundle.entry.filter(x => x.resource.resourceType === "Observation").map(x => x.resource);

    expect(report.status).toBe("final");
    expect(report.subject.reference).toBe(`Patient/${patient.id}`);
    expect(report.result).toHaveLength(1);
    expect(report.result[0].reference).toBe(`Observation/${observations[0].id}`);
    expect(observations[0].subject.reference).toBe(`Patient/${patient.id}`);
    expect(observations[0].valueQuantity.value).toBe(37);
    expect(observations[0].valueQuantity.code).toBe("REL-LEVEL");
    expect(JSON.stringify(bundle)).not.toContain("Do not export this name");
    expect(JSON.stringify(bundle)).not.toContain("dB HL");
    expect(JSON.stringify(bundle)).not.toContain("LOINC");
  });

  it("marks incomplete sessions preliminary and missing relative levels explicitly", () => {
    const session = createSession();
    recordResponse(session, {
      ear: "left", frequencyHz: 500, response: "not_heard"
    });
    const bundle = buildExploratoryFhirBundle(session);
    const report = bundle.entry.find(x => x.resource.resourceType === "DiagnosticReport").resource;
    const observation = bundle.entry.find(x => x.resource.resourceType === "Observation").resource;
    expect(report.status).toBe("preliminary");
    expect(observation.status).toBe("preliminary");
    expect(observation.dataAbsentReason.coding[0].code).toBe("unknown");
  });
});
