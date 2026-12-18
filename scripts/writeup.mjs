// Weekly write-ups for every automatically built team (not the hand-written Bills): a full recap of
// the last game, a preview of the next one, "What changed", extra facts and "Did you know?" notes for
// players, written by an AI model from the team's data and ESPN's game summary (the AP recap,
// scoring plays, injuries).
//
// Two engines, chosen by which key is set:
//   GROQ_API_KEY       free: an open-weight model on Groq (default openai/gpt-oss-120b), ESPN facts only.
//                      The free plan allows only a few thousand tokens a minute and about 200K a day,
//                      so teams are written one at a time; when the daily limit is reached the rest
//                      wait for the next run (the workflow runs on several mornings).
//   ANTHROPIC_API_KEY  paid: Claude (default claude-opus-5-5) with web search for the week's news.
//                      Wins when both keys are set.
//
// A team is skipped when its write-up already covers the coming week; pass --force to rewrite.
// The result goes to data/writeups/<ABBR>.json; scripts/build-data.mjs lays it over the ESPN data.
//
// Usage: node scripts/writeup.mjs [--force] [ABBR ...]
// Env: WRITEUP_MODEL (model id), WRITEUP_SEARCHES (Claude only: web searches per team, default 4).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TEAMS = path.join(ROOT, "data", "teams"), OUT = path.join(ROOT, "data", "writeups");
const SITE = "https://site.api.espn.com/apis/site/v2/sports/football/nfl";
const ENGINE = process.env.ANTHROPIC_API_KEY ? "claude" : process.env.GROQ_API_KEY ? "groq" : null;
const MODEL = process.env.WRITEUP_MODEL || (ENGINE === "claude" ? "claude-opus-5-5" : "openai/gpt-oss-120b");
const SEARCHES = ENGINE === "claude" ? Number(process.env.WRITEUP_SEARCHES ?? 4) : 0;
const SMALL = ENGINE === "groq";      // keep each request under the free plan's per-minute token limit
const report = (level, msg) => console.error(process.env.GITHUB_ACTIONS ? `::${level}::${String(msg).replace(/\r?\n/g, " | ")}` : msg);
const sleep = ms => new Promise(ok => setTimeout(ok, ms));

async function espn(url) {
  for (let i = 1; i <= 3; i++) {
    try { const r = await fetch(url); if (r.ok) return await r.json(); } catch {}
    await sleep(1500 * i);
  }
  return null;
}
const plain = html => String(html || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();

// The facts the model works from: ESPN's summary of one game, trimmed to what a writer needs.
async function gameFacts(id) {
  const s = id && await espn(`${SITE}/summary?event=${id}`);
  if (!s) return null;
  const a = s.article || {};
  return {
    recap: a.headline ? { headline: a.headline, story: plain(a.story).slice(0, SMALL ? 3500 : 9000) } : undefined,
    scoring: (s.scoringPlays || []).slice(0, SMALL ? 14 : 40).map(p => `Q${p.period && p.period.number} ${p.team && p.team.abbreviation}: ${String(p.text || "").trim()} (${p.awayScore}-${p.homeScore})`),
    injuries: (s.injuries || []).map(t => ({ team: t.team && t.team.abbreviation,
      list: (t.injuries || []).slice(0, SMALL ? 10 : 30).map(i => `${i.athlete && i.athlete.displayName} (${i.athlete && i.athlete.position && i.athlete.position.abbreviation}): ${i.status}${i.details && i.details.type ? `, ${i.details.type}` : ""}`) })),
  };
}

const SYSTEM = `You write the weekly content of a fan's NFL gameday sheet: one page per team, read on game night.
Write in American English for a knowledgeable fan, with US units and dates. Be specific and accurate: use names,
numbers and turning points from the facts given${SEARCHES ? " and from what you find with web search" : ""}. Never invent a stat, a
quote or an injury. When the facts do not settle something, leave it out. Write your own sentences: do not copy
sentences from the AP recap${SEARCHES ? " or from web pages" : ""}.
State records exactly as given: a team with any loss is not unbeaten or perfect. Say nothing about the opponent
beyond the opponent facts given: no guesses about its health, form or plans. "changes" are news since the
previous week (the last result, streaks, standings, injury report moves, roster moves), never season totals.

Reply with one JSON object and nothing else (no code fence), in exactly this shape:
{
  "recap": { "wk": <week of the last game played>, "head": "<headline, max 70 characters>", "paragraphs": ["<3 to 5 paragraphs>"] } (wk 0 and no paragraphs if no game was played),
  "preview": { "wk": <week of the next game>, "head": "<headline, max 70 characters>", "paragraphs": ["<2 to 4 paragraphs: stakes, matchups to watch, injuries${SEARCHES ? ", betting line if known" : ""}>"] } (wk 0 and no paragraphs if there is no next game),
  "changes": ["<3 to 6 one-line items: what changed for the team since last week>"],
  "trivia": [["<short value, e.g. 12 or 3-0 or 41%>", "<what it means, lower case, max 90 characters>"]],
  "players": [{ "name": "<exact player name as listed>", "note": "<one 'Did you know?' fact from the facts given, max 200 characters, or empty>", "inj": "<injury detail for a player on the injury report, max 60 characters, without the status word, or empty>" }]
}
Give 4 to 6 trivia items and 4 to 10 players entries (the most interesting players).
Use only player names from the list. Paragraphs are plain text without markdown.`;

// Groq's strict structured output needs every field required and no free-form keys.
const SCHEMA = (() => {
  const str = { type: "string" }, part = { type: "object", additionalProperties: false, required: ["wk", "head", "paragraphs"],
    properties: { wk: { type: "integer" }, head: str, paragraphs: { type: "array", items: str } } };
  return { type: "object", additionalProperties: false, required: ["recap", "preview", "changes", "trivia", "players"], properties: {
    recap: part, preview: part, changes: { type: "array", items: str },
    trivia: { type: "array", items: { type: "array", items: str } },
    players: { type: "array", items: { type: "object", additionalProperties: false, required: ["name", "note", "inj"], properties: { name: str, note: str, inj: str } } },
  } };
})();

function teamBrief(d) {
  const games = (d.games || []).filter(g => !g.bye).map(g => g.pf != null ? `Wk${g.wk} ${g.opp} ${g.pf}-${g.pa}${g.ot ? " OT" : ""}` : `Wk${g.wk} ${g.opp} ${g.when || g.label || ""}`);
  const bench = SMALL ? [] : [...((d.bench && d.bench.off) || []), ...((d.bench && d.bench.def) || [])];
  const people = [...(d.players || []), ...bench]
    .map(p => `${p.name} (${p.pos}${p.inj ? `, ${p.inj}` : ""}${(p.st || []).length ? `; ${p.st.slice(0, SMALL ? 2 : 4).map(s => `${s[0]} ${s[1]}`).join(", ")}` : ""}${!SMALL && p.age ? `; age ${p.age}, ${p.exp ?? "?"} seasons, ${p.col || ""}` : ""})`);
  return [
    `Team: ${d.team.name}, ${d.team.division}, head coach ${d.team.coach}, ${d.team.season} season, record ${d.team.record}, ${d.team.ppg} points per game, ${d.team.papg} allowed.`,
    `Schedule: ${games.join("; ")}`,
    `Players: ${people.join("; ")}`,
    `Leaders: receiving ${JSON.stringify(d.leaders && d.leaders.receiving)}, rushing ${JSON.stringify(d.leaders && d.leaders.rushing)}.`,
    `Team numbers: ${(d.kpis || []).concat(d.trivia || []).map(k => `${k[0]} ${k[1]}`).join("; ")}.`,
  ].join("\n");
}

// The model's JSON, checked; anything malformed is dropped rather than published.
function clean(x, d) {
  const str = (s, max) => typeof s === "string" && s.trim() ? s.trim().slice(0, max) : null;
  // Small models still call an 11-2 team "unbeaten": such sentences are dropped when the team has lost.
  const lost = /-[1-9]/.test(String(d.team.record || "").replace(/[–—]/g, "-"));
  const fix = p => !lost ? p : p.split(/(?<=[.!?])\s+/).filter(s => !/\b(unbeaten|undefeated|(stay|remain|still|keep \w+) perfect|perfect (record|season|start|mark|in))\b/i.test(s)).join(" ");
  const paras = a => Array.isArray(a) ? a.map(p => str(fix(String(p || "")), 2000)).filter(Boolean).slice(0, 6) : [];
  const part = o => o && Number.isInteger(+o.wk) && paras(o.paragraphs).length ? { wk: +o.wk, head: str(fix(String(o.head || "")), 90) || undefined, paragraphs: paras(o.paragraphs) } : null;
  const names = new Set([...(d.players || []), ...((d.bench && d.bench.off) || []), ...((d.bench && d.bench.def) || [])].map(p => p.name));
  const list = Array.isArray(x && x.players) ? x.players : Object.entries((x && x.players) || {}).map(([name, v]) => ({ name, ...v }));
  const players = {};
  for (const v of list) {
    if (!v || !names.has(v.name)) continue;
    const o = {}; const note = str(v.note, 240), inj = str(String(v.inj || "").replace(/\(?\b(questionable|doubtful|probable|out|injured reserve|IR|day-to-day)\b\)?/gi, "").replace(/^[\s,;:·-]+|[\s,;:·-]+$/g, "").replace(/\s{2,}/g, " "), 70);
    if (note) o.note = note; if (inj) o.inj = inj;
    if (Object.keys(o).length) players[v.name] = o;
  }
  return {
    recap: part(x && x.recap), preview: part(x && x.preview),
    changes: Array.isArray(x && x.changes) ? x.changes.map(c => str(c, 200)).filter(Boolean).slice(0, 8) : [],
    trivia: Array.isArray(x && x.trivia) ? x.trivia.filter(t => Array.isArray(t) && str(t[0], 20) && str(t[1], 120)).map(t => [str(t[0], 20), str(t[1], 120)]).slice(0, 6) : [],
    players,
  };
}

class DailyLimit extends Error {}

// ---------- Engines: (system, user) → { text, model, in, out } ----------
async function askClaude(system, user) {
  const { default: Anthropic } = await import("@anthropic-ai/sdk");
  const client = new Anthropic();
  const messages = [{ role: "user", content: user }];
  const tools = SEARCHES > 0 ? [{ type: "web_search_20260318", name: "web_search", max_uses: SEARCHES }] : [];
  let msg, tin = 0, tout = 0;
  // A server-side search can pause a long turn (pause_turn); it then continues where it stopped.
  for (let round = 0; round < 4; round++) {
    msg = await client.beta.messages.stream({
      model: MODEL, max_tokens: 32000, system, messages, tools,
      output_config: { effort: "medium" },
      betas: ["server-side-fallback-2026-07-01"], fallbacks: "default",
    }).finalMessage();
    tin += msg.usage.input_tokens + (msg.usage.cache_read_input_tokens || 0); tout += msg.usage.output_tokens;
    if (msg.stop_reason !== "pause_turn") break;
    messages.push({ role: "assistant", content: msg.content });
  }
  if (msg.stop_reason === "refusal") throw new Error("Claude declined");
  if (msg.stop_reason === "max_tokens") throw new Error("reply cut short (max_tokens)");
  return { text: msg.content.filter(b => b.type === "text").map(b => b.text).join(""), model: msg.model || MODEL, in: tin, out: tout };
}

async function askGroq(system, user) {
  for (let attempt = 1; ; attempt++) {
    const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${process.env.GROQ_API_KEY}` },
      body: JSON.stringify({
        model: MODEL, temperature: 0.4, max_completion_tokens: 3200, reasoning_effort: "low",
        messages: [{ role: "system", content: system }, { role: "user", content: user }],
        response_format: { type: "json_schema", json_schema: { name: "writeup", strict: true, schema: SCHEMA } },
      }),
    });
    const body = await r.text();
    if (r.ok) {
      const d = JSON.parse(body), c = d.choices && d.choices[0];
      if (c && c.finish_reason === "length") throw new Error("reply cut short (max_completion_tokens)");
      return { text: (c && c.message && c.message.content) || "", model: d.model || MODEL, in: (d.usage || {}).prompt_tokens || 0, out: (d.usage || {}).completion_tokens || 0 };
    }
    if (r.status === 429) {
      // Per-day limits (requests or tokens per day) end the run; per-minute ones only wait.
      if (/per day|\bRPD\b|\bTPD\b/i.test(body)) throw new DailyLimit(body.slice(0, 200));
      const wait = Math.min(120, Number(r.headers.get("retry-after")) || 30 * attempt);
      if (attempt <= 6) { await sleep(wait * 1000 + 500); continue; }
    }
    if (r.status >= 500 && attempt <= 3) { await sleep(5000 * attempt); continue; }
    throw new Error(`Groq HTTP ${r.status}: ${body.slice(0, 300)}`);
  }
}

async function writeTeam(abbr, force) {
  const d = JSON.parse(fs.readFileSync(path.join(TEAMS, `${abbr}.json`), "utf8"));
  if (d.meta && d.meta.curated) return null;
  const last = (d.games || []).filter(g => g.pf != null).pop(), next = (d.games || []).find(g => g.upcoming);
  const file = path.join(OUT, `${abbr}.json`);
  let prev = {}; try { prev = JSON.parse(fs.readFileSync(file, "utf8")); } catch {}
  if (prev.season !== d.team.season) prev = {};
  if (!force && prev.written && prev.forWeek === (next ? next.wk : null)) return "skip";

  const [lf, nf] = await Promise.all([last ? gameFacts(last.id) : null, next ? gameFacts(next.id) : null]);
  // The opponent, from its own file, so the preview does not have to guess.
  let opp = null; try { opp = next && JSON.parse(fs.readFileSync(path.join(TEAMS, `${String(next.opp).replace(/^@/, "")}.json`), "utf8")); } catch {}
  const oppBrief = opp ? `OPPONENT: ${opp.team.name}, ${opp.team.division}, record ${opp.team.record}, ${opp.team.ppg} points per game, ${opp.team.papg} allowed. Last results: ${(opp.games || []).filter(g => g.pf != null).slice(-3).map(g => `Wk${g.wk} ${g.opp} ${g.pf}-${g.pa}`).join("; ")}. Key players: ${(opp.players || []).filter(p => [ "QB", "RB", "WR", "TE" ].includes(p.pos) || p.inj).slice(0, SMALL ? 10 : 20).map(p => `${p.name} (${p.pos}${p.inj ? ", " + p.inj : ""})`).join("; ")}.` : "";
  const user = [
    teamBrief(d),
    last ? `LAST GAME (week ${last.wk}, ${last.opp}, ${last.pf}-${last.pa}). ESPN facts: ${JSON.stringify({ recap: lf && lf.recap, scoring: lf && lf.scoring })}` : "No game played yet: leave the recap empty.",
    next ? `NEXT GAME (week ${next.wk}, ${next.opp}, ${next.when || ""}). Current preview: ${JSON.stringify(next.preview)}. Injury report: ${JSON.stringify(nf && nf.injuries)}` : "No next game: leave the preview empty.",
    oppBrief,
    (d.meta.changes || []).length && prev.forWeek !== (next ? next.wk : null) ? `Changes found automatically since last week: ${d.meta.changes.join("; ")}.` : "",
    SEARCHES > 0 ? `Search the web for this week's news on the ${d.team.name} (injuries, roster moves, storylines, betting line for the next game) before writing.` : "",
  ].filter(Boolean).join("\n\n");

  const res = ENGINE === "claude" ? await askClaude(SYSTEM, user) : await askGroq(SYSTEM, user);
  const text = res.text.trim(), json = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
  let parsed; try { parsed = JSON.parse(json); } catch { throw new Error(`reply was not JSON: ${text.slice(0, 200)}`); }
  const w = clean(parsed, d);
  if (!w.recap && !w.preview) throw new Error("reply had neither a recap nor a preview");

  const out = {
    season: d.team.season, written: new Date().toISOString(), model: res.model,
    forWeek: next ? next.wk : null,
    games: { ...(prev.games || {}), ...(w.recap ? { [w.recap.wk]: { head: w.recap.head, recap: w.recap.paragraphs } } : {}) },
    preview: w.preview ? { wk: w.preview.wk, head: w.preview.head, text: w.preview.paragraphs } : null,
    changes: w.changes, trivia: w.trivia, players: w.players,
  };
  fs.mkdirSync(OUT, { recursive: true });
  fs.writeFileSync(file, JSON.stringify(out, null, 1) + "\n");
  return res;
}

if (!ENGINE) { report("warning", "Ei GROQ_API_KEY- eikä ANTHROPIC_API_KEY-avainta: viikkotekstejä ei kirjoiteta."); process.exit(0); }
const args = process.argv.slice(2), force = args.includes("--force");
const only = args.filter(a => /^[A-Za-z]{2,3}$/.test(a)).map(s => s.toUpperCase());
const all = fs.readdirSync(TEAMS).filter(f => f.endsWith(".json")).map(f => f.replace(/\.json$/, ""));
const queue = (only.length ? all.filter(a => only.includes(a)) : all).slice();
const errors = []; let tin = 0, tout = 0, done = 0, skipped = 0, stopped = "";
console.log(`Moottori: ${ENGINE}, malli ${MODEL}.`);
// Claude takes four teams at a time; the free Groq plan one, with a pause to stay under its per-minute limit.
await Promise.all(Array.from({ length: ENGINE === "claude" ? 4 : 1 }, async () => {
  for (let abbr; !stopped && (abbr = queue.shift());) {
    try {
      const r = await writeTeam(abbr, force);
      if (r === "skip") { skipped++; continue; }
      if (!r) continue;
      tin += r.in; tout += r.out; done++; console.log(`${abbr}: ok (${r.in} in / ${r.out} out)`);
      if (ENGINE === "groq" && queue.length) await sleep(Number(process.env.WRITEUP_PAUSE_MS ?? 45000));
    } catch (e) {
      if (e instanceof DailyLimit) { stopped = `${abbr} ja ${queue.length} muuta jäivät seuraavaan ajoon (päiväraja täynnä)`; queue.unshift(abbr); break; }
      errors.push(`${abbr}: ${e && e.message ? e.message : e}`);
    }
  }
}));
console.log(`Kirjoitettu ${done}, jo ajan tasalla ${skipped}, ${tin} syöte- ja ${tout} vastaustokenia.`);
if (stopped) report("notice", stopped);
errors.forEach(e => report(errors.length > 4 ? "error" : "warning", e));
if (errors.length > 4 || (done === 0 && errors.length && !stopped)) process.exit(1);
