import { describe, it, expect } from "vitest";
import { createThresholdTracker, answerThresholdTrial } from "../js/threshold-protocol.js";

describe("secuencia adaptativa exploratoria", () => {
  it("desciende 10 unidades tras oír y asciende 5 tras no oír", () => {
    let s = createThresholdTracker(50);
    s = answerThresholdTrial(s, true);
    expect(s.level).toBe(40);
    s = answerThresholdTrial(s, false);
    expect(s.phase).toBe("ascending");
    expect(s.level).toBe(45);
  });

  it("requiere dos respuestas ascendentes en el mismo nivel", () => {
    let s = createThresholdTracker(50);
    s = answerThresholdTrial(s, true);  // 40
    s = answerThresholdTrial(s, false); // 45
    s = answerThresholdTrial(s, true);  // ascenso 50
    expect(s.finished).toBe(false);
    s = answerThresholdTrial(s, false); // primer ascenso tras bajar
    s = answerThresholdTrial(s, false); // sigue ascendiendo
    s = answerThresholdTrial(s, true);  // repite respuesta en 45
    expect(s.finished).toBe(true);
    expect(s.result).toMatchObject({ status: "threshold_found", level: 50 });
  });

  it("no inventa un umbral numérico si no hay respuesta al máximo", () => {
    let s = createThresholdTracker(90);
    s = answerThresholdTrial(s, false);
    s = answerThresholdTrial(s, false);
    expect(s.finished).toBe(true);
    expect(s.result).toMatchObject({ status: "no_response_at_max_output", level: null });
  });

  it("identifica respuesta en el piso digital como limitada", () => {
    let s = createThresholdTracker(10);
    s = answerThresholdTrial(s, true);
    s = answerThresholdTrial(s, true);
    expect(s.finished).toBe(true);
    expect(s.result.status).toBe("heard_at_digital_floor");
  });
});
