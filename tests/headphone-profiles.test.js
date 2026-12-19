import { describe, it, expect } from "vitest";
import {
  saveHeadphoneProfile,
  readHeadphoneProfiles,
  deleteHeadphoneProfile,
  matchHeadphoneProfile,
  isSpecificDeviceLabel
} from "../js/headphone-profiles.js";

function createMemoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
}

describe("headphone-profiles", () => {
  it("rechaza etiquetas genéricas para evitar falsas auto-detecciones en audífonos cableados", () => {
    expect(isSpecificDeviceLabel("Default")).toBe(false);
    expect(isSpecificDeviceLabel("Auriculares")).toBe(false);
    expect(isSpecificDeviceLabel("Sony WH-1000XM4")).toBe(true);
    expect(isSpecificDeviceLabel("OHR510")).toBe(true);
  });

  it("guarda, lee y elimina perfiles de audífonos localmente", () => {
    const storage = createMemoryStorage();
    const saved = saveHeadphoneProfile({
      modelName: "Sony WH-1000XM4",
      deviceLabel: "WH-1000XM4 Stereo",
      calibratedBy: "normal_hearing_reference",
      calibratorName: "Carlos",
      volumeNote: "50%",
      referenceDbfsByFreq: { 1000: -92, 2000: -94 }
    }, storage);
    expect(readHeadphoneProfiles(storage).length).toBe(1);
    expect(saved.calibratedBy).toBe("normal_hearing_reference");
    expect(deleteHeadphoneProfile(saved.id, storage)).toBe(true);
    expect(readHeadphoneProfiles(storage).length).toBe(0);
  });

  it("prioriza perfiles calibrados por persona sana sobre perfiles personales al auto-detectar", () => {
    const profiles = [
      { id: "p-self", modelName: "OHR510", deviceLabel: "OHR510", calibratedBy: "self_reference", referenceDbfsByFreq: { 1000: -70 } },
      { id: "p-normal", modelName: "OHR510", deviceLabel: "OHR510", calibratedBy: "normal_hearing_reference", referenceDbfsByFreq: { 1000: -94 } }
    ];
    const matched = matchHeadphoneProfile(profiles, ["Default - OHR510 (Bluetooth)"]);
    expect(matched?.id).toBe("p-normal");
  });

  it("no auto-selecciona si el dispositivo detectado es genérico", () => {
    const profiles = [
      { id: "p1", modelName: "Auriculares", deviceLabel: "Auriculares", calibratedBy: "normal_hearing_reference", referenceDbfsByFreq: { 1000: -94 } }
    ];
    expect(matchHeadphoneProfile(profiles, ["Default - Auriculares"])).toBeNull();
  });
});
