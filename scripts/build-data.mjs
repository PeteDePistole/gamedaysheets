// Writes data/index.json and data/teams/<ABBR>.json from ESPN (scripts/espn.mjs).
// A team file whose meta.curated is true is hand-written (the Bills) and is never overwritten.
// A team that fails keeps its previous file; the run still fails so the error is noticed.
// Usage: node scripts/build-data.mjs [ABBR ...]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildAll } from "./espn.mjs";
import { updateVideos } from "./videos.mjs";
import { enrich } from "./enrich.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DIR = path.join(ROOT, "data", "teams");
// In GitHub Actions an ::error:: line shows up on the run's page without opening the log.
const report = msg => console.error(process.env.GITHUB_ACTIONS ? `::error::${String(msg).replace(/\r?\n/g, " | ")}` : msg);

try {
  fs.mkdirSync(DIR, { recursive: true });
  const skip = fs.readdirSync(DIR).filter(f => f.endsWith(".json")).filter(f => {
    try { return JSON.parse(fs.readFileSync(path.join(DIR, f), "utf8")).meta.curated === true; } catch { return false; }
  }).map(f => f.replace(/\.json$/, ""));

  const only = process.argv.slice(2).map(s => s.toUpperCase());
  const { index, teams, errors } = await buildAll({ only: only.length ? only : undefined, skip, log: m => process.stdout.write(m + " ") });
  console.log();

  const write = (file, data) => fs.writeFileSync(file, JSON.stringify(data, null, 1) + "\n");
  const readJson = f => { try { return JSON.parse(fs.readFileSync(f, "utf8")); } catch { return null; } };
  for (const [abbr, data] of Object.entries(teams)) {
    const file = path.join(DIR, `${abbr}.json`);
    enrich(data, readJson(file), readJson(path.join(ROOT, "data", "writeups", `${abbr}.json`)));
    write(file, data);
  }
  write(path.join(ROOT, "data", "index.json"), index);
  console.log(`Kirjoitettu ${Object.keys(teams).length} joukkuetta, käsin ylläpidetyt: ${skip.join(", ") || "–"}.`);
  // YouTube previews and highlights (data/videos.json). A failure here never stops the data update.
  try {
    const file = path.join(ROOT, "data", "videos.json");
    let store = null; try { store = JSON.parse(fs.readFileSync(file, "utf8")); } catch {}
    store = await updateVideos(store, { season: index.season, key: process.env.YOUTUBE_API_KEY || "", log: m => console.log(m) });
    write(file, store);
  } catch (e) {
    const msg = `YouTube-videoiden haku epäonnistui: ${e && e.message ? e.message : e}`;
    console.error(process.env.GITHUB_ACTIONS ? `::warning::${msg}` : msg);
  }
  // A few teams failing (ESPN hiccups) only warns: their previous files stay, the rest is saved.
  // The run fails if many teams failed or a team has no file at all.
  const missing = index.teams.filter(t => !fs.existsSync(path.join(DIR, `${t.abbr}.json`))).map(t => t.abbr);
  const fatal = errors.length > 4 || missing.length > 0;
  const warn = msg => console.error(process.env.GITHUB_ACTIONS ? `::warning::${String(msg).replace(/\r?\n/g, " | ")}` : msg);
  errors.forEach(fatal ? report : warn);
  if (missing.length) report(`Joukkueilta puuttuu tiedosto: ${missing.join(", ")}`);
  if (fatal) process.exit(1);
} catch (e) {
  report(e && e.stack ? e.stack : e);
  process.exit(1);
}
