// Lays the weekly Claude write-ups (data/writeups/<ABBR>.json, scripts/writeup.mjs) over a team's
// ESPN data, and works out "What changed" from the previous file when there is no write-up for the
// current week. scripts/build-data.mjs calls this for every generated team on every run.

const statusWord = inj => String(inj || "").split(/ · |: /)[0];

// One-line changes between the previous file and the new data: new results and injury report moves.
export function autoChanges(prev, d) {
  const out = [];
  const before = Object.fromEntries(((prev && prev.games) || []).map(g => [g.wk, g]));
  for (const g of d.games || []) {
    if (g.pf == null || (before[g.wk] && before[g.wk].pf != null)) continue;
    const opp = String(g.opp || "").replace(/^@/, ""), verb = g.pf > g.pa ? "Beat" : g.pf < g.pa ? "Lost to" : "Tied";
    out.push(`Week ${g.wk}: ${verb} ${opp} ${g.pf}–${g.pa}${g.ot ? " in overtime" : ""}; now ${d.team.record}`);
  }
  if (prev) {
    const was = Object.fromEntries((prev.players || []).map(p => [p.name, statusWord(p.inj)]));
    for (const p of d.players || []) {
      if (!(p.name in was)) continue;
      const now = statusWord(p.inj);
      if (now && now !== was[p.name]) out.push(`${p.name} (${p.pos}) now listed ${now}`);
      else if (!now && was[p.name]) out.push(`${p.name} (${p.pos}) off the injury report`);
    }
  }
  return out;
}

export function enrich(d, prev, w) {
  const week = d.next ? d.next.week : null;
  const current = !!w && w.season === d.team.season && (w.forWeek === week || (week == null && w.forWeek == null));

  // "What changed": the write-up's list for this week, otherwise the automatic list, which keeps
  // growing while the status (e.g. "Before Week 15") stays the same.
  if (current && w.changes && w.changes.length) d.meta.changes = w.changes.slice();
  else {
    const same = prev && prev.meta && prev.meta.status === d.meta.status;
    const list = [...(same ? prev.meta.changes || [] : []), ...autoChanges(prev, d)];
    d.meta.changes = [...new Set(list)].slice(-8);
  }
  if (!w || w.season !== d.team.season) return d;

  for (const g of d.games || []) {
    const r = (w.games || {})[g.wk];
    if (r && g.pf != null && r.recap && r.recap.length) { if (r.head) g.head = r.head; g.recap = r.recap; }
    if (g.upcoming && w.preview && w.preview.wk === g.wk && w.preview.text && w.preview.text.length) {
      g.preview = w.preview.text; if (w.preview.head) g.head = w.preview.head;
    }
  }
  if (current && w.trivia && w.trivia.length) d.trivia = [...w.trivia, ...(d.trivia || [])].slice(0, 9);
  const people = [...(d.players || []), ...((d.bench && d.bench.off) || []), ...((d.bench && d.bench.def) || [])];
  for (const p of people) {
    const x = (w.players || {})[p.name]; if (!x) continue;
    if (x.note) p.note = x.note;
    // An injury detail only while ESPN still lists the player as injured.
    if (current && x.inj && p.inj) p.inj = `${statusWord(p.inj)} · ${x.inj}`;
  }
  if (current) d.sources = "ESPN public API (updated automatically); weekly texts written by Claude from ESPN data and news.";
  return d;
}
