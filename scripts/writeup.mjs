// Weekly write-ups by Claude for every automatically built team (not the hand-written Bills):
// a full recap of the last game, a preview of the next one, "What changed", extra facts and
// "Did you know?" notes for players. Claude gets the team's data, ESPN's game summary (the AP
// recap, scoring plays, injuries) and may search the web for news.
//
// The result goes to data/writeups/<ABBR>.json; scripts/build-data.mjs lays it over the ESPN data
// on every run, so the texts survive the three-hourly updates.
//
// Usage: ANTHROPIC_API_KEY=... node scripts/writeup.mjs [ABBR ...]
// Env: WRITEUP_MODEL (default claude-opus-5-5), WRITEUP_SEARCHES (web searches per team, default 4, 0 = none).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Anthropic from "@anthropic-ai/sdk";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TEAMS = path.join(ROOT, "data", "teams"), OUT = path.join(ROOT, "data", "writeups");
const SITE = "https://site.api.espn.com/apis/site/v2/sports/football/nfl";
const MODEL = process.env.WRITEUP_MODEL || "claude-opus-5-5";
const SEARCHES = Number(process.env.WRITEUP_SEARCHES ?? 4);
const report = (level, msg) => console.error(process.env.GITHUB_ACTIONS ? `::${level}::${String(msg).replace(/\r?\n/g, " | ")}` : msg);

const client = new Anthropic();

async function espn(url) {
  for (let i = 1; i <= 3; i++) {
    try { const r = await fetch(url); if (r.ok) return await r.json(); } catch {}
    await new Promise(ok => setTimeout(ok, 1500 * i));
  }
  return null;
}
const plain = html => String(html || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();

// The facts Claude works from: ESPN's summary of one game, trimmed to what a writer needs.
async function gameFacts(id) {
  const s = id && await espn(`${SITE}/summary?event=${id}`);
  if (!s) return null;
  const a = s.article || {};
  return {
    recap: a.headline ? { headline: a.headline, story: plain(a.story).slice(0, 9000) } : undefined,
    scoring: (s.scoringPlays || []).map(p => `Q${p.period && p.period.number} ${p.clock && p.clock.displayValue} ${p.team && p.team.abbreviation}: ${String(p.text || "").trim()} (${p.awayScore}-${p.homeScore})`),
    injuries: (s.injuries || []).map(t => ({ team: t.team && t.team.abbreviation,
      list: (t.injuries || []).map(i => `${i.athlete && i.athlete.displayName} (${i.athlete && i.athlete.position && i.athlete.position.abbreviation}): ${i.status}${i.details && i.details.type ? `, ${i.details.type}` : ""}`) })),
  };
}

const SYSTEM = `You write the weekly content of a fan's NFL gameday sheet: one page per team, read on game night.
Write in American English for a knowledgeable fan, with US units and dates. Be specific and accurate: use names,
numbers and turning points from the facts given and from what you find with web search. Never invent a stat, a
quote or an injury. When the facts do not settle something, leave it out. Write your own sentences: do not copy
sentences from the AP recap or from web pages.

Reply with one JSON object and nothing else (no code fence), in exactly this shape:
{
  "recap": { "wk": <week of the last game played>, "head": "<headline, max 70 characters>", "paragraphs": ["<3 to 5 paragraphs>"] } or null,
  "preview": { "wk": <week of the next game>, "head": "<headline, max 70 characters>", "paragraphs": ["<2 to 4 paragraphs: stakes, matchups to watch, injuries, betting line if known>"] } or null,
  "changes": ["<3 to 6 one-line items: what changed for the team since last week>"],
  "trivia": [["<short value, e.g. 12 or 3-0 or 41%>", "<what it means, lower case, max 90 characters>"]],
  "players": { "<exact player name as listed>": { "note": "<optional: one 'Did you know?' fact, max 200 characters>", "inj": "<optional: injury detail for a player on the injury report, max 60 characters, without the status word>" } }
}
Give 4 to 6 trivia items and notes for 6 to 12 of the listed players (the most interesting ones).
Use only player names from the list. Paragraphs are plain text without markdown.`;

function teamBrief(d) {
  const games = (d.games || []).filter(g => !g.bye).map(g => g.pf != null ? `Week ${g.wk} ${g.opp}: ${g.pf}-${g.pa}${g.ot ? " OT" : ""}` : `Week ${g.wk} ${g.opp}: ${g.when || g.label || ""}`);
  const people = [...(d.players || []), ...((d.bench && d.bench.off) || []), ...((d.bench && d.bench.def) || [])]
    .map(p => `${p.name} (#${p.n} ${p.pos}${p.inj ? `, ${p.inj}` : ""}${(p.st || []).length ? `; ${p.st.map(s => `${s[0]} ${s[1]}`).join(", ")}` : ""})`);
  return [
    `Team: ${d.team.name}, ${d.team.division}, head coach ${d.team.coach}, ${d.team.season} season, record ${d.team.record}, ${d.team.ppg} points per game, ${d.team.papg} allowed.`,
    `Schedule and results:\n${games.join("\n")}`,
    `Players on the page:\n${people.join("\n")}`,
    `Leaders: receiving ${JSON.stringify(d.leaders && d.leaders.receiving)}, rushing ${JSON.stringify(d.leaders && d.leaders.rushing)}.`,
    `Team numbers: ${(d.kpis || []).concat(d.trivia || []).map(k => `${k[0]} ${k[1]}`).join("; ")}.`,
  ].join("\n\n");
}

// The model's JSON, checked; anything malformed is dropped rather than published.
function clean(x, d) {
  const str = (s, max) => typeof s === "string" && s.trim() ? s.trim().slice(0, max) : null;
  const paras = a => Array.isArray(a) ? a.map(p => str(p, 2000)).filter(Boolean).slice(0, 6) : [];
  const part = o => o && Number.isInteger(+o.wk) && paras(o.paragraphs).length ? { wk: +o.wk, head: str(o.head, 90) || undefined, paragraphs: paras(o.paragraphs) } : null;
  const names = new Set([...(d.players || []), ...((d.bench && d.bench.off) || []), ...((d.bench && d.bench.def) || [])].map(p => p.name));
  const players = {};
  for (const [name, v] of Object.entries((x && x.players) || {})) {
    if (!names.has(name) || !v) continue;
    const o = {}; const note = str(v.note, 240), inj = str(v.inj, 70);
    if (note) o.note = note; if (inj) o.inj = inj;
    if (Object.keys(o).length) players[name] = o;
  }
  return {
    recap: part(x && x.recap), preview: part(x && x.preview),
    changes: Array.isArray(x && x.changes) ? x.changes.map(c => str(c, 200)).filter(Boolean).slice(0, 8) : [],
    trivia: Array.isArray(x && x.trivia) ? x.trivia.filter(t => Array.isArray(t) && str(t[0], 20) && str(t[1], 120)).map(t => [str(t[0], 20), str(t[1], 120)]).slice(0, 6) : [],
    players,
  };
}

async function writeTeam(abbr) {
  const d = JSON.parse(fs.readFileSync(path.join(TEAMS, `${abbr}.json`), "utf8"));
  if (d.meta && d.meta.curated) return null;
  const last = (d.games || []).filter(g => g.pf != null).pop(), next = (d.games || []).find(g => g.upcoming);
  const [lf, nf] = await Promise.all([last ? gameFacts(last.id) : null, next ? gameFacts(next.id) : null]);
  const user = [
    teamBrief(d),
    last ? `LAST GAME (week ${last.wk}, ${last.opp}, ${last.pf}-${last.pa}). ESPN facts:\n${JSON.stringify({ recap: lf && lf.recap, scoring: lf && lf.scoring })}` : "No game played yet: recap is null.",
    next ? `NEXT GAME (week ${next.wk}, ${next.opp}, ${next.when || ""}). Current preview on the page: ${JSON.stringify(next.preview)}. Injury report: ${JSON.stringify(nf && nf.injuries)}` : "No next game: preview is null.",
    SEARCHES > 0 ? `Search the web for this week's news on the ${d.team.name} (injuries, roster moves, storylines, betting line for the next game) before writing.` : "",
  ].filter(Boolean).join("\n\n");

  const messages = [{ role: "user", content: user }];
  const tools = SEARCHES > 0 ? [{ type: "web_search_20260318", name: "web_search", max_uses: SEARCHES }] : [];
  let msg, usage = { in: 0, out: 0 };
  // A server-side search can pause a long turn (pause_turn); it then continues where it stopped.
  for (let round = 0; round < 4; round++) {
    msg = await client.beta.messages.stream({
      model: MODEL, max_tokens: 32000, system: SYSTEM, messages, tools,
      output_config: { effort: "medium" },
      betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
    }).finalMessage();
    usage.in += msg.usage.input_tokens + (msg.usage.cache_read_input_tokens || 0); usage.out += msg.usage.output_tokens;
    if (msg.stop_reason !== "pause_turn") break;
    messages.push({ role: "assistant", content: msg.content });
  }
  if (msg.stop_reason === "refusal") throw new Error("Claude declined");
  if (msg.stop_reason === "max_tokens") throw new Error("reply cut short (max_tokens)");
  const text = msg.content.filter(b => b.type === "text").map(b => b.text).join("").trim();
  const json = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
  let parsed; try { parsed = JSON.parse(json); } catch { throw new Error(`reply was not JSON: ${text.slice(0, 200)}`); }
  const w = clean(parsed, d);

  // Keep earlier weeks' recaps; this run adds the newest one.
  const file = path.join(OUT, `${abbr}.json`);
  let prev = {}; try { prev = JSON.parse(fs.readFileSync(file, "utf8")); } catch {}
  if (prev.season !== d.team.season) prev = {};
  const out = {
    season: d.team.season, written: new Date().toISOString(), model: msg.model || MODEL,
    forWeek: next ? next.wk : null,
    games: { ...(prev.games || {}), ...(w.recap ? { [w.recap.wk]: { head: w.recap.head, recap: w.recap.paragraphs } } : {}) },
    preview: w.preview ? { wk: w.preview.wk, head: w.preview.head, text: w.preview.paragraphs } : null,
    changes: w.changes, trivia: w.trivia, players: w.players,
  };
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(file, JSON.stringify(out, null, 1) + "\n");
  return usage;
}

const only = process.argv.slice(2).map(s => s.toUpperCase());
const all = fs.readdirSync(TEAMS).filter(f => f.endsWith(".json")).map(f => f.replace(/\.json$/, ""));
const queue = (only.length ? all.filter(a => only.includes(a)) : all).slice();
const errors = []; let tin = 0, tout = 0, done = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let abbr; (abbr = queue.shift());) {
    try { const u = await writeTeam(abbr); if (u) { tin += u.in; tout += u.out; done++; console.log(`${abbr}: ok (${u.in} in / ${u.out} out)`); } }
    catch (e) { errors.push(`${abbr}: ${e && e.message ? e.message : e}`); }
  }
}));
console.log(`Kirjoitettu ${done} joukkuetta, ${tin} syöte- ja ${tout} vastaustokenia.`);
errors.forEach(e => report(errors.length > 4 ? "error" : "warning", e));
if (errors.length > 4 || (done === 0 && errors.length)) process.exit(1);
