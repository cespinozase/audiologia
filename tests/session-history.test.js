import { describe, expect, it } from "vitest";
import { deleteSessionFromHistory, readSessionHistory, saveSessionToHistory } from "../js/session-history.js";

function storageMock() {
  const data = new Map();
  return {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, String(value))
  };
}
describe("local session history", () => {
  it("saves and updates a session without duplicates", () => {
    const storage = storageMock();
    const session = { id: "s1", responses: [{ frequencyHz: 500 }], status: "in_progress" };
    saveSessionToHistory(session, storage);
    saveSessionToHistory({ ...session, status: "completed" }, storage);
    const history = readSessionHistory(storage);
    expect(history).toHaveLength(1);
    expect(history[0].status).toBe("completed");
    expect(history[0].persistence).toBe("local_browser_only");
  });
  it("deletes a session", () => {
    const storage = storageMock();
    saveSessionToHistory({ id: "s1", responses: [] }, storage);
    expect(deleteSessionFromHistory("s1", storage)).toBe(true);
    expect(readSessionHistory(storage)).toHaveLength(0);
  });
  it("rejects malformed sessions", () => {
    expect(() => saveSessionToHistory({ id: 1 }, storageMock())).toThrow();
  });
});
