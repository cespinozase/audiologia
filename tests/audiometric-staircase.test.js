import { describe, expect, it } from "vitest";
import { createStaircase, recordStaircaseResponse, staircaseSummary } from "../js/audiometric-staircase.js";

describe("exploratory adaptive staircase", () => {
  it("starts at a relative digital level, not a clinical dB value", () => {
    const s = createStaircase();
    expect(s.level).toBe(70);
    expect(s.note).toContain("no representa dB");
  });
  it("decreases by 10 after heard and increases by 5 after not heard", () => {
    const s = createStaircase();
    recordStaircaseResponse(s, "heard");
    expect(s.level).toBe(60);
    recordStaircaseResponse(s, "not_heard");
    expect(s.level).toBe(65);
  });
  it("records direction reversals", () => {
    const s = createStaircase();
    recordStaircaseResponse(s, "heard");
    recordStaircaseResponse(s, "not_heard");
    recordStaircaseResponse(s, "heard");
    expect(s.reversals).toBe(2);
  });
  it("does not count misses as threshold responses", () => {
    const s = createStaircase();
    recordStaircaseResponse(s, "not_heard");
    recordStaircaseResponse(s, "heard");
    recordStaircaseResponse(s, "not_heard");
    recordStaircaseResponse(s, "not_heard");
    recordStaircaseResponse(s, "not_heard");
    expect(s.completed).toBe(false);
  });
  it("stops after two heard ascending presentations at the same relative level", () => {
    const s = createStaircase();
    recordStaircaseResponse(s, "not_heard"); // 70, starts ascent
    recordStaircaseResponse(s, "heard");     // 75, ascending hit #1
    recordStaircaseResponse(s, "not_heard"); // 65
    recordStaircaseResponse(s, "not_heard"); // 70, starts ascent
    recordStaircaseResponse(s, "heard");     // 75, ascending hit #2
    expect(s.completed).toBe(true);
    expect(s.outcome).toBe("exploratory_2_of_3_same_level");
    expect(staircaseSummary(s).clinicalInterpretation).toBeNull();
  });
  it("rejects invalid responses and levels", () => {
    expect(() => createStaircase({ startLevel: 120 })).toThrow();
    expect(() => recordStaircaseResponse(createStaircase(), "maybe")).toThrow();
  });
});
