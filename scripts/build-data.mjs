// Writes data/index.json and data/teams/<ABBR>.json from ESPN (scripts/espn.mjs).
// A team file whose meta.curated is true is hand-written (the Bills) and is never overwritten.
// Usage: node scripts/build-data.mjs [ABBR ...]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildAll } from "./espn.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR = path.join(ROOT, "data", "teams");
fs.mkdirSync(DIR, { recursive: true });

const skip = fs.readdirSync(DIR).filter(f => f.endsWith(".json")).filter(f => {
  try { return JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8")).meta.curated === true; } catch { return false; }
}).map(f => f.replace(/\.json$/, ""));

const only = process.argv.slice(2).map(s => s.toUpperCase());
const { index, teams } = await buildAll({ only: only.length ? only : undefined, skip, log: m => process.stdout.write(m + " ") });
console.log();

const write = (file, data) => fs.writeFileSync(file, JSON.stringify(data, null, 1) + "\n");
for (const [abbr, data] of Object.entries(teams)) write(path.join(DIR, `${abbr}.json`), data);
write(path.join(ROOT, "data", "index.json"), index);
console.log(`Kirjoitettu ${Object.keys(teams).length} joukkuetta, käsin ylläpidetyt: ${skip.join(", ") || "–"}.`);
