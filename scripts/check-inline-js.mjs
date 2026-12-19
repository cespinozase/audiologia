import { readFileSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const sources = [];
for (const htmlPath of ["index.html", "audiogram.html"]) {
  const html = readFileSync(new URL("../" + htmlPath, import.meta.url), "utf8");
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)];
  for (const [index, match] of scripts.entries()) {
    if (/\bsrc\s*=/.test(match[1]) || !match[2].trim()) continue;
    sources.push({ label: htmlPath + " inline script " + (index + 1), source: match[2] });
  }
}
for (const jsPath of [
  "sw.js",
  "js/audiology-core.js",
  "js/audio-engine.js",
  "js/headphone-profiles.js",
  "js/session-quality.js",
  "js/audiogram-classification.js",
  "js/audiometric-staircase.js",
  "js/clinical-readiness.js",
  "js/session-history.js",
  "js/ambient-noise.js",
  "js/report-builder.js",
  "js/whatsapp-share.js"
]) {
  sources.push({
    label: jsPath,
    source: readFileSync(new URL("../" + jsPath, import.meta.url), "utf8")
  });
}

const dir = mkdtempSync(join(tmpdir(), "audiologia-check-"));
let failed = false;
try {
  for (const [index, item] of sources.entries()) {
    const file = join(dir, "check-" + index + ".mjs");
    writeFileSync(file, item.source, "utf8");
    const result = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
    if (result.status !== 0) {
      failed = true;
      process.stderr.write("\nError de sintaxis en " + item.label + "\n");
      process.stderr.write(result.stderr || result.stdout);
    }
  }
  if (failed) process.exitCode = 1;
  else process.stdout.write("Sintaxis correcta en " + sources.length + " scripts JavaScript.\n");
} finally {
  rmSync(dir, { recursive: true, force: true });
}
