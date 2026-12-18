import { readFileSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const openingTag = '<script type="module">';
const closingTag = "</script>";
const start = html.indexOf(openingTag);
const end = html.indexOf(closingTag, start + openingTag.length);
if (start < 0 || end < 0 || html.indexOf(openingTag, start + openingTag.length) >= 0) {
  throw new Error("No se encontró exactamente un script de módulo integrado en index.html.");
}
const source = html.slice(start + openingTag.length, end);
const dir = mkdtempSync(join(tmpdir(), "audiologia-check-"));
const file = join(dir, "inline.mjs");
try {
  writeFileSync(file, source, "utf8");
  const result = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
  if (result.status !== 0) {
    process.stderr.write(result.stderr || result.stdout);
    process.exitCode = result.status ?? 1;
  } else {
    process.stdout.write("Sintaxis del módulo JavaScript integrado: correcta.\n");
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
