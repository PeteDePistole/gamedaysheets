// Builds the gameday data for every NFL team from ESPN's public API, in the same shape as the
// hand-written Bills data (docs/data-schema.md). Works in Node 20+ and in a browser: it only needs
// fetch. scripts/build-data.mjs runs it in GitHub Actions and writes the files.

const SITE = "https://site.api.espn.com/apis/site/v2/sports/football/nfl";
const CORE = "https://sports.core.api.espn.com/v2/sports/football/leagues/nfl";

// ESPN uses WSH for Washington; the page and the files use WAS.
export const fixAbbr = a => (a === "WSH" ? "WAS" : a);

async function getJson(url, tries = 4) {
  // ESPN sometimes answers 404 or 5xx for a moment; a 404 only counts after the last try.
  for (let i = 1; ; i++) {
    let status = 0;
    try {
      const r = await fetch(url, { headers: { accept: "application/json" } });
      if (r.ok) return await r.json();
      status = r.status;
      throw new Error(`HTTP ${r.status}`);
    } catch (e) {
      if (i >= tries) { if (status === 404) return null; throw new Error(`${url}: ${e.message}`); }
      await new Promise(ok => setTimeout(ok, 1500 * i));
    }
  }
}
const must = (data, what) => { if (!data) throw new Error(`ESPN returned no ${what}`); return data; };

// ---------- US English formatting ----------
const num = (v, dec = 0) => {
  const n = Number(String(v).replace(/,/g, ""));
  if (!Number.isFinite(n)) return String(v);
  return n.toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec });
};
const dash = s => String(s || "").replace(/-/g, "–");
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
const ET = "America/New_York";
const etParts = iso => {
  const p = {};
  new Intl.DateTimeFormat("en-US", { timeZone: ET, weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", hour12: true })
    .formatToParts(new Date(iso)).forEach(x => { p[x.type] = x.value; });
  const m = new Intl.DateTimeFormat("en-US", { timeZone: ET, month: "numeric" }).format(new Date(iso));
  return { wd: p.weekday, mon: p.month, m: +m, d: +p.day, hm: `${p.hour}:${p.minute} ${String(p.dayPeriod || "").toUpperCase()}`.trim() };
};
// "SAT 12/19" (US Eastern date) for the season strip
export const dayLabel = iso => { const e = etParts(iso); return `${e.wd.toUpperCase()} ${e.m}/${e.d}`; };
// "Sat, Dec 19 · 8:20 PM ET · CBS". The page adds the viewer's own time from the ISO kick-off.
export function whenText(iso, timeValid, tv) {
  const e = etParts(iso);
  return [`${e.wd}, ${e.mon} ${e.d}`, timeValid === false ? "Time TBD" : `${e.hm} ET`, tv].filter(Boolean).join(" · ");
}

const POS_EN = {
  QB: "Quarterback", RB: "Running back", FB: "Fullback", WR: "Wide receiver", TE: "Tight end",
  LT: "Left tackle", LG: "Left guard", C: "Center", RG: "Right guard", RT: "Right tackle",
  DE: "Defensive end", DT: "Defensive tackle", NT: "Nose tackle", OLB: "Outside linebacker / edge",
  ILB: "Inside linebacker", MLB: "Middle linebacker", LB: "Linebacker", CB: "Cornerback",
  NB: "Nickel corner", FS: "Free safety", SS: "Strong safety", S: "Safety",
  K: "Kicker", P: "Punter", LS: "Long snapper", "KR/PR": "Kick and punt returner",
};
const INJ_EN = { out: "Out", questionable: "Questionable", doubtful: "Doubtful", "injured reserve": "Injured reserve (IR)",
  "day-to-day": "Day-to-day", suspension: "Suspended", "physically unable to perform": "PUP list", probable: "Probable" };

// ---------- Field templates (x, y on the 0–100 grid of docs/data-schema.md) ----------
// Linemen stand 10 units apart; medallions in one column are at least 16 units apart.
const OFF = { qb: ["QB", 50, 70], rb: ["RB", 62, 71], fb: ["FB", 50, 86], te: ["TE", 80, 48],
  lt: ["LT", 30, 48], lg: ["LG", 40, 48], c: ["C", 50, 48], rg: ["RG", 60, 48], rt: ["RT", 70, 48] };
const WR_SPOTS = [[7, 46, "(X)"], [93, 46, "(Z)"], [19, 54, "(slot)"]];
// Defensive keys differ between 3-4 and 4-3 fronts; four down linemen get their own spacing.
const DEF34 = { lde: ["DE", 36, 40], nt: ["NT", 50, 40], rde: ["DE", 64, 40], wlb: ["OLB", 20, 40], slb: ["OLB", 80, 40],
  lolb: ["OLB", 20, 40], rolb: ["OLB", 80, 40],
  lilb: ["ILB", 40, 56], rilb: ["ILB", 60, 56], mlb: ["ILB", 50, 56], lcb: ["CB", 7, 44], rcb: ["CB", 93, 44],
  fs: ["FS", 36, 80], ss: ["SS", 64, 74], nb: ["NB", 22, 58] };
const DEF43 = { lde: ["DE", 26, 40], ldt: ["DT", 42, 40], rdt: ["DT", 58, 40], rde: ["DE", 74, 40], dt: ["DT", 50, 40], nt: ["NT", 50, 40],
  wlb: ["OLB", 30, 58], mlb: ["MLB", 50, 58], slb: ["OLB", 70, 58], lilb: ["ILB", 40, 58], rilb: ["ILB", 60, 58],
  lolb: ["OLB", 14, 58], rolb: ["OLB", 86, 58], lcb: ["CB", 7, 40], rcb: ["CB", 93, 40],
  fs: ["FS", 36, 80], ss: ["SS", 64, 76], nb: ["NB", 18, 60] };
const ST = { ls: ["LS", 50, 58], p: ["P", 50, 76], pk: ["K", 40, 86] };

// Season stats for the card, by position: [leaders category, label, decimals]
const CARD_STATS = {
  QB: [["passingYards", "Passing yards"], ["passingTouchdowns", "Passing TDs"], ["interceptions_thrown", "Interceptions"], ["rushingYards", "Rushing yards"]],
  RB: [["rushingYards", "Rushing yards"], ["rushingTouchdowns", "Rushing TDs"], ["receptions", "Receptions"], ["receivingYards", "Receiving yards"]],
  FB: [["rushingYards", "Rushing yards"], ["receptions", "Receptions"], ["receivingYards", "Receiving yards"]],
  WR: [["receivingYards", "Receiving yards"], ["receptions", "Receptions"], ["receivingTouchdowns", "Receiving TDs"]],
  TE: [["receivingYards", "Receiving yards"], ["receptions", "Receptions"], ["receivingTouchdowns", "Receiving TDs"]],
  DEF: [["totalTackles", "Tackles"], ["sacks", "Sacks", 1], ["interceptions", "Interceptions"]],
  KR: [["receivingYards", "Receiving yards"], ["rushingYards", "Rushing yards"], ["receptions", "Receptions"]],
};
// Divisions do not change; ESPN's standing text sometimes gives the conference rank instead.
const DIVISION = Object.fromEntries(Object.entries({
  "AFC East": "BUF MIA NE NYJ", "AFC North": "BAL CIN CLE PIT", "AFC South": "HOU IND JAX TEN", "AFC West": "DEN KC LV LAC",
  "NFC East": "DAL NYG PHI WAS", "NFC North": "CHI DET GB MIN", "NFC South": "ATL CAR NO TB", "NFC West": "ARI LAR SF SEA",
}).flatMap(([d, list]) => list.split(" ").map(a => [a, d])));
// Season-stat labels as they read after a number in a bench tile: "409 pass yds"
const DESC_EN = { "Passing yards": "pass yds", "Rushing yards": "rush yds", "Receiving yards": "rec yds",
  "Receptions": "rec", "Tackles": "tackles", "Sacks": "sacks", "Interceptions": "INT", "Passing TDs": "pass TD",
  "Rushing TDs": "rush TD", "Receiving TDs": "rec TD" };
const DEF_POS = new Set(["DE", "DT", "NT", "OLB", "ILB", "MLB", "LB", "CB", "NB", "FS", "SS", "S"]);

const refId = ref => (String(ref || "").match(/athletes\/(\d+)/) || [])[1];
const inchToFt = h => h ? `${Math.floor(h / 12)}'${h % 12}` : undefined;

// The depth chart lists each spot with athletes in rank order; `slot` separates the three WR spots.
function spots(chart, key) {
  const pos = chart && chart.positions && chart.positions[key];
  if (!pos) return [];
  const bySlot = {};
  for (const a of pos.athletes || []) (bySlot[a.slot] = bySlot[a.slot] || []).push(a);
  return Object.keys(bySlot).sort((a, b) => a - b).map(s => bySlot[s].sort((a, b) => a.rank - b.rank).map(a => refId(a.athlete && a.athlete.$ref)).filter(Boolean));
}

function injuryText(a) {
  const i = (a.injuries || [])[0]; if (!i) return undefined;
  const s = String(i.status || (i.type && i.type.description) || "").toLowerCase();
  return INJ_EN[s] || cap(s) || undefined;
}

// ---------- One team ----------
export async function buildTeam(t, ctx) {
  const id = t.id, yr = ctx.season;
  const [info, sched, post, roster, depth, leaders, stats] = await Promise.all([
    getJson(`${SITE}/teams/${id}`).then(d => must(d, "team")),
    getJson(`${SITE}/teams/${id}/schedule`).then(d => must(d, "schedule")),
    getJson(`${SITE}/teams/${id}/schedule?seasontype=3`).catch(() => null),
    getJson(`${SITE}/teams/${id}/roster`).then(d => must(d, "roster")),
    getJson(`${CORE}/seasons/${yr}/teams/${id}/depthcharts`),
    getJson(`${CORE}/seasons/${yr}/types/2/teams/${id}/leaders`).catch(() => null),
    getJson(`${SITE}/teams/${id}/statistics`).catch(() => null),
  ]);
  const abbr = fixAbbr(t.abbreviation);

  // Roster by athlete id
  const R = {};
  for (const g of roster.athletes || []) for (const a of g.items || []) R[a.id] = a;

  // Leaders: athlete id → {category: {value, display}}
  const L = {}, LCAT = {};
  for (const c of (leaders && leaders.categories) || []) {
    LCAT[c.name] = [];
    for (const l of c.leaders || []) {
      const aid = refId(l.athlete && l.athlete.$ref); if (!aid) continue;
      (L[aid] = L[aid] || {})[c.name] = { value: l.value, display: l.displayValue };
      LCAT[c.name].push([aid, l.value]);
    }
  }
  // QB interceptions thrown come in the passing leader's display value ("250/388, 3081 YDS, 20 TD, 13 INT").
  for (const aid of Object.keys(L)) {
    const d = L[aid].passingLeader && L[aid].passingLeader.display;
    const m = d && d.match(/(\d+) INT/); if (m) L[aid].interceptions_thrown = { value: +m[1] };
  }

  const statsFor = (aid, pos) => {
    const s = L[aid]; if (!s) return [];
    const list = CARD_STATS[DEF_POS.has(pos) ? "DEF" : pos] || CARD_STATS[pos === "KR/PR" ? "KR" : ""] || [];
    return list.filter(([k]) => s[k] && s[k].value).map(([k, label, dec]) => [num(s[k].value, dec || 0), label]);
  };

  const person = (aid, extra) => {
    const a = R[aid]; if (!a) return null;
    const pos = extra.pos;
    const p = { u: extra.u, n: +a.jersey || 0, name: a.displayName, short: a.lastName || a.displayName, pos, role: extra.role || POS_EN[pos] || pos,
      age: a.age, ht: inchToFt(a.height), wt: a.weight, exp: a.experience ? a.experience.years : undefined,
      col: a.college ? (a.college.name || a.college) : undefined, st: statsFor(aid, pos), id: aid };
    const inj = injuryText(a); if (inj) p.inj = inj;
    if (extra.x != null) { p.x = extra.x; p.y = extra.y; }
    return p;
  };

  // Depth chart formations
  const charts = (depth && depth.items) || [];
  const offChart = charts.find(c => /WR/i.test(c.name)) || charts.find(c => c.positions && c.positions.qb);
  const stChart = charts.find(c => /special/i.test(c.name)) || charts.find(c => c.positions && c.positions.pk);
  const defChart = charts.find(c => c !== offChart && c !== stChart);

  const players = [], backups = { off: [], def: [], st: [] }, used = new Set();
  const take = (chart, key, u, spec, ranks) => {
    // first listed athlete who is on the roster and not already placed
    const list = ranks.filter(aid => R[aid] && !used.has(aid));
    const start = list[0]; if (!start) return;
    const p = person(start, { u, pos: spec.pos, role: spec.role, x: spec.x, y: spec.y }); if (!p) return;
    used.add(start);
    const bk = list[1] ? R[list[1]] : null;
    p.bk = bk ? bk.displayName : "–";
    players.push(p);
    if (list[1]) backups[u].push([list[1], spec.pos]);
  };

  if (offChart) {
    for (const [key, [pos, x, y]] of Object.entries(OFF)) {
      if (key === "fb") continue;
      const s = spots(offChart, key)[0]; if (s) take(offChart, key, "off", { pos, x, y }, s);
    }
    spots(offChart, "wr").slice(0, 3).forEach((s, i) => {
      const [x, y, tag] = WR_SPOTS[i];
      take(offChart, "wr", "off", { pos: "WR", role: `Wide receiver ${tag}`, x, y }, s);
    });
  }
  if (defChart) {
    const keys = Object.keys(defChart.positions || {});
    const four = keys.includes("ldt") || keys.includes("rdt") || (keys.includes("lde") && keys.includes("rde") && (keys.includes("dt") || keys.includes("ldt")));
    const T = four ? DEF43 : DEF34;
    let placed = 0;
    for (const key of keys.filter(k => k !== "nb")) {
      const spec = T[key]; if (!spec) continue;
      spots(defChart, key).forEach((s, i) => {
        if (i > 0 || placed >= 11) return;
        take(defChart, key, "def", { pos: spec[0], role: POS_EN[spec[0]], x: spec[1], y: spec[2] }, s);
        placed = players.filter(p => p.u === "def").length;
      });
    }
    if (players.filter(p => p.u === "def").length < 11 && T.nb) {
      const s = spots(defChart, "nb")[0]; if (s) take(defChart, "nb", "def", { pos: "NB", x: T.nb[1], y: T.nb[2] }, s);
    }
  }
  if (stChart) {
    for (const [key, [pos, x, y]] of Object.entries(ST)) {
      const s = spots(stChart, key)[0]; if (!s) continue;
      // The punter usually holds as well; a special-teams player may also start elsewhere.
      const list = s.filter(aid => R[aid]);
      if (!list[0]) continue;
      const p = person(list[0], { u: "st", pos, x, y }); if (!p) continue;
      p.bk = list[1] ? R[list[1]].displayName : "–";
      players.push(p);
    }
    const ret = [...(spots(stChart, "pr")[0] || []), ...(spots(stChart, "kr")[0] || [])].filter(aid => R[aid]);
    if (ret[0]) {
      const p = person(ret[0], { u: "st", pos: "KR/PR", x: 50, y: 14 });
      if (p) { p.bk = ret.find(a => a !== ret[0]) ? R[ret.find(a => a !== ret[0])].displayName : "–"; players.push(p); }
    }
  }
  // Safety net for unusual depth charts: a medallion that would overlap an earlier one (under 10
  // units apart sideways and 16 up and down) steps back until it is clear.
  for (const u of ["off", "def", "st"]) {
    const ps = players.filter(p => p.u === u && p.pos !== "KR/PR");
    ps.forEach((p, j) => {
      for (let guard = 0; guard < 6 && ps.slice(0, j).some(q => Math.abs(q.x - p.x) < 10 && Math.abs(q.y - p.y) < 16); guard++) p.y = Math.min(100, p.y + 16);
    });
  }

  // Bench: the backups at each spot, as full player objects with a one-line description.
  const bench = { off: [], def: [], st: [] };
  for (const u of ["off", "def"]) {
    const seen = new Set();
    for (const [aid, pos] of backups[u]) {
      if (seen.has(aid) || players.some(p => p.id === aid)) continue; seen.add(aid);
      const b = person(aid, { u, pos }); if (!b) continue;
      const top = b.st[0];
      b.desc = `${pos}${top ? ` · ${top[0]} ${DESC_EN[top[1]] || top[1].toLowerCase()}` : ""}`;
      bench[u].push(b);
    }
    bench[u] = bench[u].slice(0, 8);
  }

  // Schedule
  const recOf = c => { const r = (c.record || c.records || []).find(x => x.type === "total") || (c.record || c.records || [])[0]; return r ? dash(r.displayValue || r.summary) : ""; };
  const tvOf = comp => { const b = (comp.broadcasts || [])[0]; return b ? ((b.media && b.media.shortName) || (b.names || [])[0] || "") : ""; };
  // Box-score lines in ESPN's own shorthand, lower-cased: "22/30, 222 yds, 2 TD, 1 INT"
  const lineEn = s => String(s || "").replace(/ YDS/g, " yds").replace(/ CAR/g, " car").replace(/ REC/g, " rec");
  const leaderLines = c => (c.leaders || []).map(l => {
    const x = ((l && l.leaders) || [])[0]; if (!x || !x.athlete) return null;
    return `${x.athlete.displayName} ${lineEn(x.displayValue)}`;
  }).filter(Boolean);
  // Recap headline from the team's best performer of the game: "Caleb Williams throws for 222 yards, 2 TDs"
  const headline = c => {
    const best = (c.leaders || []).map(l => ({ l, x: ((l && l.leaders) || [])[0] })).filter(o => o.x && o.x.athlete)
      .sort((a, b) => (b.x.value || 0) - (a.x.value || 0))[0];
    if (!best) return "";
    const d = String(best.x.displayValue || ""), yds = (d.match(/(\d+) YDS/) || [])[1], td = +((d.match(/(\d+) TD/) || [])[1] || 0);
    if (!yds) return "";
    const verb = best.l.name === "passingLeader" ? "throws for" : best.l.name === "rushingLeader" ? "runs for" : "catches";
    const rec = best.l.name === "receivingLeader" ? (d.match(/(\d+) REC/) || [])[1] : null;
    const what = rec ? `${rec} for ${yds} yards` : `${yds} yards`;
    return `${best.x.athlete.displayName} ${verb} ${what}${td ? `, ${td} TD${td === 1 ? "" : "s"}` : ""}`;
  };

  const events =[...((sched && sched.events) || []), ...((post && post.events) || [])];
  const ROUNDS = { 1: "WC", 2: "DIV", 3: "AFC", 4: "PRO", 5: "SB" };
  const games = [];
  let nextGame = null;
  for (const ev of events) {
    const comp = ev.competitions[0], me = comp.competitors.find(c => String(c.team.id) === String(id)), op = comp.competitors.find(c => c !== me);
    if (!me || !op) continue;
    const playoff = ev.seasonType && +ev.seasonType.type === 3;
    const wk = playoff ? 18 + ev.week.number - (ev.week.number >= 5 ? 1 : 0) : ev.week.number;
    const oAbbr = fixAbbr(op.team.abbreviation), home = me.homeAway === "home";
    const g = { wk, opp: (home ? "" : "@") + oAbbr, id: String(ev.id) };
    if (playoff) {
      g.rd = ROUNDS[ev.week.number] || "PO";
      if (g.rd === "AFC" && t.conference === "NFC") g.rd = "NFC";
      if (g.rd === "PRO") continue;
    }
    const state = comp.status.type.state, oName = op.team.displayName || oAbbr;
    const place = comp.venue && comp.venue.fullName;
    if (state === "post") {
      g.pf = +(me.score && (me.score.value ?? me.score)); g.pa = +(op.score && (op.score.value ?? op.score));
      if ((comp.status.period || 4) > 4) g.ot = true;
      const mine = leaderLines(me), theirs = leaderLines(op);
      g.head = headline(me) || `${t.shortDisplayName} ${g.pf}–${g.pa} ${op.team.shortDisplayName || oName}`;
      const hi = Math.max(g.pf, g.pa), lo = Math.min(g.pf, g.pa);
      const verb = g.pf > g.pa ? "beat" : g.pf < g.pa ? "fell to" : "tied";
      const where = place ? ` at ${place}` : home ? " at home" : " on the road";
      const recap = [`The ${t.displayName} ${verb} the ${oName} ${hi}–${lo}${g.ot ? " in overtime" : ""}${where}.`];
      if (mine.length) recap.push(`${t.shortDisplayName || t.displayName}: ${mine.join("; ")}.`);
      if (theirs.length) recap.push(`${op.team.shortDisplayName || oName}: ${theirs.join("; ")}.`);
      const r1 = recOf(me); if (r1) recap.push(`Record after the game: ${r1}.`);
      g.recap = recap;
    } else {
      const tv = tvOf(comp), timeOk = comp.timeValid !== false && ev.timeValid !== false;
      g.label = state === "in" ? "LIVE" : dayLabel(ev.date);
      const when = whenText(ev.date, timeOk, tv);
      if (timeOk) g.kick = ev.date;
      if (!nextGame) {
        nextGame = { ev, op, home, when, tv, timeOk };
        g.upcoming = true;
        g.head = `${home ? "vs." : "at"} ${oName}`;
        g.when = when;
      } else { g.future = true; g.when = when; }
    }
    games.push(g);
  }
  const bye = sched && sched.byeWeek;
  if (bye && !games.some(g => g.wk === bye)) games.push({ wk: +bye, bye: true });
  games.sort((a, b) => a.wk - b.wk);

  // Team record and points
  const recItem = ((info.team.record || {}).items || []).find(i => i.type === "total") || ((info.team.record || {}).items || [])[0] || {};
  const rstat = n => ((recItem.stats || []).find(s => s.name === n) || {}).value;
  const record = dash(recItem.summary || "0-0");
  const division = DIVISION[abbr] || "";
  const coach = (roster.coach || [])[0];

  // Next-game preview text, filled in once the opponent's record is known (see buildAll).
  let next = null;
  if (nextGame) {
    const g = games.find(x => x.upcoming), oAbbr = fixAbbr(nextGame.op.team.abbreviation);
    next = { week: g.wk, opp: oAbbr, title: nextGame.op.team.displayName, when: nextGame.when, short: g.label };
    if (nextGame.timeOk) next.kick = nextGame.ev.date;
    g.preview = [];
    ctx.previews.push({ abbr, oAbbr, g, next, home: nextGame.home, venue: nextGame.ev.competitions[0].venue });
  }

  // Injury details from the next game's summary ("Questionable · Knee"); the roster only has the status.
  if (nextGame) {
    const sum = await getJson(`${SITE}/summary?event=${nextGame.ev.id}`).catch(() => null);
    const mine = ((sum && sum.injuries) || []).find(x => x.team && String(x.team.id) === String(id));
    const detail = {};
    for (const i of (mine && mine.injuries) || []) {
      const name = i.athlete && i.athlete.displayName, d = i.details || {};
      const what = [d.side && !/not specified/i.test(d.side) ? d.side : "", d.type || ""].join(" ").trim();
      if (name && what && !/not specified/i.test(what)) detail[name] = what;
    }
    for (const p of [...players, ...bench.off, ...bench.def]) if (p.inj && detail[p.name]) p.inj = `${p.inj} · ${detail[p.name]}`;
  }

  // KPIs from team statistics
  const S = {};
  for (const c of (stats && stats.results && stats.results.stats && stats.results.stats.categories) || [])
    for (const s of c.stats) if (!(c.name + "." + s.name in S)) S[c.name + "." + s.name] = s.value;
  const kpis = [];
  if (S["passing.yardsPerGame"] != null) kpis.push([num(S["passing.yardsPerGame"], 1), "passing yards per game"]);
  if (S["rushing.rushingYardsPerGame"] != null) kpis.push([num(S["rushing.rushingYardsPerGame"], 1), "rushing yards per game"]);
  if (S["defensive.sacks"] != null) kpis.push([num(S["defensive.sacks"]), "sacks by the defense"]);
  if (S["miscellaneous.totalTakeaways"] != null) kpis.push([num(S["miscellaneous.totalTakeaways"]), `takeaways (${num(S["defensiveInterceptions.interceptions"] || 0)} INT, ${num(S["general.fumblesRecovered"] || 0)} fumble recoveries)`]);

  const nameOf = aid => (R[aid] && R[aid].displayName) || null;
  const top = (cat, n) => (LCAT[cat] || []).filter(([aid]) => nameOf(aid)).sort((a, b) => b[1] - a[1]).slice(0, n).map(([aid, v]) => [nameOf(aid), Math.round(v)]);

  // Short facts
  const items = (info.team.record || {}).items || [];
  const sub = type => dash((items.find(i => i.type === type) || {}).summary || "");
  const trivia = [];
  const pf = rstat("pointsFor"), pa = rstat("pointsAgainst");
  if (pf != null && pa != null) trivia.push([`${pf - pa > 0 ? "+" : ""}${num(pf - pa)}`, `point differential (${num(pf)} scored, ${num(pa)} allowed)`]);
  if (sub("home")) trivia.push([sub("home"), "at home"]);
  if (sub("road")) trivia.push([sub("road"), "on the road"]);
  let streak = 0, kind = "";
  for (const g of games.filter(g => g.pf != null).reverse()) { const r = g.pf > g.pa ? "W" : g.pf < g.pa ? "L" : "T"; if (!kind) kind = r; if (r !== kind) break; streak++; }
  if (streak >= 2 && kind !== "T") trivia.push([String(streak), `straight ${kind === "W" ? "wins" : "losses"}`]);
  if (S["kicking.fieldGoalPct"] != null) trivia.push([num(S["kicking.fieldGoalPct"], 1) + "%", `field goals made (${num(S["kicking.fieldGoalsMade"])} of ${num(S["kicking.fieldGoalAttempts"])})`]);

  players.forEach(p => { delete p.id; });
  Object.values(bench).forEach(list => list.forEach(b => { delete b.id; delete b.x; delete b.y; }));

  return {
    meta: { updated: ctx.updated, status: next ? (next.week > 18 ? "Playoffs" : `Before Week ${next.week}`) : "Season over", changes: [], auto: true },
    team: { name: t.displayName, abbr, division, coach: coach ? `${coach.firstName} ${coach.lastName}` : "", season: yr, record,
      ppg: num(rstat("avgPointsFor") || 0, 1), papg: num(rstat("avgPointsAgainst") || 0, 1),
      color: "#" + (t.color || "333333"), color2: "#" + (t.alternateColor || "999999") },
    next, games, players, bench,
    leaders: { receiving: top("receivingYards", 5), rushing: top("rushingYards", 5) },
    kpis, trivia,
    sources: "ESPN public API (updated automatically).",
  };
}

// ---------- Next round for the front page ----------
async function nextRound() {
  let sb = await getJson(`${SITE}/scoreboard`);
  const done = s => s && s.events && s.events.length && s.events.every(e => e.competitions[0].status.type.state === "post");
  if (done(sb)) {
    const wk = sb.week.number, type = sb.season.type;
    let n = await getJson(`${SITE}/scoreboard?seasontype=${type}&week=${wk + 1}`);
    if (!n || !n.events || !n.events.length) n = await getJson(`${SITE}/scoreboard?seasontype=3&week=1`);
    if (n && n.events && n.events.length) sb = n;
  }
  const type = sb.season.type, wk = sb.week.number;
  const label = type === 3 ? ({ 1: "Wild Card Round", 2: "Divisional Round", 3: "Conference Championships", 5: "Super Bowl" }[wk] || "Playoffs") : `Week ${wk}`;
  // The page shows the day and time in the viewer's own time zone from `date`; `tbd` marks an unset time.
  const games = sb.events.map(ev => {
    const c = ev.competitions[0], h = c.competitors.find(x => x.homeAway === "home"), a = c.competitors.find(x => x.homeAway === "away");
    const st = c.status.type.state, b = (c.broadcasts || [])[0];
    const g = { date: ev.date, home: fixAbbr(h.team.abbreviation), away: fixAbbr(a.team.abbreviation),
      tv: b ? ((b.names || [])[0] || (b.media && b.media.shortName) || "") : "", state: st };
    if (c.timeValid === false || ev.timeValid === false) g.tbd = true;
    if (st !== "pre") { g.hs = +h.score; g.as = +a.score; g.detail = c.status.type.shortDetail; }
    return g;
  }).sort((x, y) => x.date.localeCompare(y.date));
  return { type, week: wk, label, games, bye: ((sb.week && sb.week.teamsOnBye) || []).map(t => fixAbbr(t.abbreviation)) };
}


// ---------- Everything ----------
// options.only: list of abbreviations to build (default all); options.skip: abbreviations whose
// team file is hand-written and must not be generated (still listed on the front page).
export async function buildAll({ only, skip = [], concurrency = 4, log = () => {} } = {}) {
  const list = await getJson(`${SITE}/teams`);
  const teams = list.sports[0].leagues[0].teams.map(x => x.team).filter(t => t.isActive !== false);
  const now = new Date();
  const hel = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Helsinki", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).format(now).replace(" ", "T");
  const offH = Math.round((new Date(hel + "Z") - now) / 3600000);
  const ctx = { season: 0, updated: `${hel}+${String(offH).padStart(2, "0")}:00`, previews: [] };
  const round = await nextRound();
  const sb0 = await getJson(`${SITE}/scoreboard`);
  ctx.season = (sb0.season && sb0.season.year) || now.getFullYear();

  const index = { updated: ctx.updated, season: ctx.season, teams: [], round };
  const out = {}, errors = [];
  const queue = teams.slice();
  const work = async () => {
    for (let t; (t = queue.shift());) {
      const abbr = fixAbbr(t.abbreviation);
      const info = (await getJson(`${SITE}/teams/${t.id}`).catch(() => null)) || { team: {} };
      const rec = (((info.team.record || {}).items || [])[0] || {}).summary || "0-0";
      const division = DIVISION[abbr] || "";
      t.conference = division.slice(0, 3);
      index.teams.push({ abbr, name: t.displayName, short: t.shortDisplayName, location: t.location, division, record: dash(rec),
        standing: info.team.standingSummary || "", color: "#" + (t.color || "333333"), color2: "#" + (t.alternateColor || "999999"),
        curated: skip.includes(abbr) || undefined });
      if (skip.includes(abbr) || (only && !only.includes(abbr))) continue;
      log(`${abbr}…`);
      try { out[abbr] = await buildTeam(t, ctx); }
      catch (e) { errors.push(`${abbr}: ${e && e.stack ? e.stack.split("\n").slice(0, 3).join(" | ") : e}`); }
    }
  };
  await Promise.all(Array.from({ length: concurrency }, work));
  index.teams.sort((a, b) => a.name.localeCompare(b.name, "en"));


  // Previews need both teams' records, so they are written last.
  const byAbbr = Object.fromEntries(index.teams.map(t => [t.abbr, t]));
  for (const pv of ctx.previews) {
    const me = byAbbr[pv.abbr], op = byAbbr[pv.oAbbr]; if (!me || !op) continue;
    pv.next.title = `${op.name} (${op.record})`;
    pv.g.head = `${pv.home ? "vs." : "at"} ${op.name} (${op.record})`;
    pv.g.preview = [
      `The ${me.name} (${me.record}) ${pv.home ? "host" : "visit"} the ${op.name} (${op.record})${pv.venue && pv.venue.fullName ? ` at ${pv.venue.fullName}` : ""}.`,
      [me.standing && `${me.name}: ${standing(me.standing)}`, op.standing && `${op.name}: ${standing(op.standing)}`].filter(Boolean).join(". ") + ".",
    ].filter(s => s !== ".");
  }
  return { index, teams: out, errors };
}

// "15th in National Football Conference" → "15th in the NFC"; "1st in AFC East" stays.
function standing(s) {
  const m = String(s).match(/^(\d+(?:st|nd|rd|th)) in (.+)$/);
  if (!m) return s;
  const grp = { "American Football Conference": "the AFC", "National Football Conference": "the NFC" }[m[2]] || m[2];
  return `${m[1]} in ${grp}`;
}
