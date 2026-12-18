import { readFileSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const matches = [...html.matchAll(/<script\\s+type=["']module["']\\s*>([\\s\\S]*?)<\\/script>/gi)];
if (matches.length !== 1) {
  throw new Error(`Se esperaba un único script de módulo en index.html; encontrados: ${matches.length}`);
}
const dir = mkdtempSync(join(tmpdir(), "audiologia-check-"));
const file = join(dir, "inline.mjs");
try {
  writeFileSync(file, matches[0][1], "utf8");
  const result = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
  if (result.status !== 0) {
    process.stderr.write(result.stderr || result.stdout);
    process.exitCode = result.status ?? 1;
  } else {
    process.stdout.write("Sintaxis del módulo JavaScript integrado: correcta.\\n");
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
