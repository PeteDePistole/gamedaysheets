// Finds the NFL's official YouTube game previews and game highlights and keeps them in
// data/videos.json, by team and week: { games: { BUF: { "14": { highlights: "<id>", preview: "<id>" } } } }.
// The page reads that file, so the hand-written Bills data gets its videos too.
//
// With a YouTube Data API key (env YOUTUBE_API_KEY) it reads the NFL channel's uploads playlist
// back to the start of the season, so every game is found. Without a key it falls back to the
// channel's public feed, which only lists the 15 newest uploads.
//
// Official titles (away team first):
//   "Buffalo Bills vs Green Bay Packers Game Highlights | 2026 NFL Season Week 14"
//   "Cleveland Browns vs New York Giants | 2026 Week 15 Game Preview"
// Bump when parseTitle changes: the next run with a key then reads the whole season again.
const PARSER = 2;
const CHANNEL = "UCDVYQ4Zhbm3S2dlz7P1GBDg";           // youtube.com/@NFL
const UPLOADS = "UU" + CHANNEL.slice(2);

const NAMES = {
  "Arizona Cardinals": "ARI", "Atlanta Falcons": "ATL", "Baltimore Ravens": "BAL", "Buffalo Bills": "BUF", "Carolina Panthers": "CAR",
  "Chicago Bears": "CHI", "Cincinnati Bengals": "CIN", "Cleveland Browns": "CLE", "Dallas Cowboys": "DAL", "Denver Broncos": "DEN",
  "Detroit Lions": "DET", "Green Bay Packers": "GB", "Houston Texans": "HOU", "Indianapolis Colts": "IND", "Jacksonville Jaguars": "JAX",
  "Kansas City Chiefs": "KC", "Las Vegas Raiders": "LV", "Los Angeles Chargers": "LAC", "Los Angeles Rams": "LAR", "Miami Dolphins": "MIA",
  "Minnesota Vikings": "MIN", "New England Patriots": "NE", "New Orleans Saints": "NO", "New York Giants": "NYG", "New York Jets": "NYJ",
  "Philadelphia Eagles": "PHI", "Pittsburgh Steelers": "PIT", "San Francisco 49ers": "SF", "Seattle Seahawks": "SEA",
  "Tampa Bay Buccaneers": "TB", "Tennessee Titans": "TEN", "Washington Commanders": "WAS",
};
// Nicknames too, in case a title leaves the city out ("Bills vs Packers ...").
const NICK = Object.fromEntries(Object.entries(NAMES).map(([n, a]) => [n.split(" ").pop(), a]));
const ROUND = { "wild card": 19, "divisional": 20, "conference championship": 21, "afc championship": 21, "nfc championship": 21, "super bowl": 22 };

const clean = s => String(s || "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();
// Any team name in a title, full name or nickname ("Buffalo Bills", "Bills"), longest first.
const TEAM_RE = new RegExp(`\\b(${[...Object.keys(NAMES), ...Object.keys(NICK)].sort((a, b) => b.length - a.length)
  .map(s => s.replace(/\s+/g, "\\s+")).join("|")})\\b`, "gi");
const team = s => { s = clean(s); const k = Object.keys(NAMES).find(n => n.toLowerCase() === s.toLowerCase()) || Object.keys(NICK).find(n => n.toLowerCase() === s.toLowerCase()); return k ? (NAMES[k] || NICK[k]) : null; };

// One video title → {kind, away, home, season, wk, rank} or null when it is not an official preview or
// highlights video. `rank` orders highlights: "Game Highlights" (3) beat other highlights (2) and "Extended Highlights" (1),
// which the NFL posts instead for some prime-time games.
export function parseTitle(title) {
  const t = clean(title);
  if (/\b(full game|top \d+|best|every|mic'?d|all-22|condensed)\b/i.test(t)) return null;
  let kind = null, rank = 2;
  if (/\bPreview\b/i.test(t)) kind = "preview";
  else if (/\bExtended Highlights\b/i.test(t)) { kind = "highlights"; rank = 1; }
  else if (/\bGame Highlights\b/i.test(t)) { kind = "highlights"; rank = 3; }
  else if (/\bHighlights\b/i.test(t)) kind = "highlights";
  if (!kind) return null;
  // The first two teams named, with only "vs"/"vs."/"at"/"@" between them: away first, as the NFL writes it.
  const hits = [...t.matchAll(TEAM_RE)];
  if (hits.length < 2) return null;
  const [a, b] = hits;
  // Titles start with the matchup; a longer lead-in ("Josh Allen's 5-TD game: ...") is about a player, not the game.
  if (a.index > 20 || /'s\b/.test(t.slice(0, a.index))) return null;
  const between = t.slice(a.index + a[0].length, b.index);
  if (!/^\s*(vs\.?|v\.?|at|@)\s*$/i.test(between)) return null;
  const away = team(a[0]), home = team(b[0]);
  if (!away || !home || away === home) return null;
  const rest = t.slice(b.index + b[0].length);
  const season = +((rest.match(/\b(20\d\d)\b/) || [])[1] || 0);
  let wk = +((rest.match(/\bWeek (\d{1,2})\b/i) || [])[1] || 0);
  if (!wk) { const r = Object.keys(ROUND).find(k => rest.toLowerCase().includes(k)); if (r) wk = ROUND[r]; }
  if (!wk) return null;
  return { kind, away, home, season, wk, rank };
}

async function getText(url) {
  const r = await fetch(url, { headers: { "user-agent": "gamedaysheets" } });
  if (!r.ok) throw new Error(`${url.replace(/key=[^&]+/, "key=…")}: HTTP ${r.status}`);
  return r.text();
}

// Uploads newer than `since` (ISO), newest first: [{id, title, published}].
async function uploads({ key, since, maxPages = 150 }) {
  if (!key) {
    const xml = await getText(`https://www.youtube.com/feeds/videos.xml?channel_id=${CHANNEL}`);
    return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, e]) => ({
      id: (e.match(/<yt:videoId>([^<]+)/) || [])[1], title: clean((e.match(/<title>([^<]*)/) || [])[1]), published: (e.match(/<published>([^<]+)/) || [])[1],
    })).filter(v => v.id);
  }
  const out = [];
  let page = "";
  for (let i = 0; i < maxPages; i++) {
    const d = JSON.parse(await getText(`https://www.googleapis.com/youtube/v3/playlistItems?part=snippet&maxResults=50&playlistId=${UPLOADS}&key=${encodeURIComponent(key)}${page ? "&pageToken=" + page : ""}`));
    let older = false;
    for (const it of d.items || []) {
      const s = it.snippet || {}, published = s.publishedAt;
      if (since && published < since) { older = true; continue; }
      out.push({ id: s.resourceId && s.resourceId.videoId, title: clean(s.title), published });
    }
    if (older || !d.nextPageToken) break;
    page = d.nextPageToken;
  }
  return out.filter(v => v.id);
}

// Reads new uploads and adds every official preview and highlights video of `season` to `store`.
// Returns the updated store and a count of what was found.
export async function updateVideos(store, { season, key, log = () => {} } = {}) {
  const s = store && store.season === season && store.parser === PARSER ? store : { season, parser: PARSER, games: {} };
  s.games = s.games || {};
  // With a key: everything since the newest upload seen before (two days of overlap), or the whole
  // season the first time. Without a key there is only the feed's latest 15.
  const since = key ? (s.scanned && s.full ? new Date(Date.parse(s.scanned) - 2 * 864e5).toISOString() : `${season}-07-01T00:00:00Z`) : null;
  const list = await uploads({ key, since });
  let added = 0;
  // Oldest first, so a re-upload (newer) replaces the original.
  for (const v of list.slice().reverse()) {
    const p = parseTitle(v.title);
    // Playoff titles may carry the calendar year of January (season + 1).
    if (!p || (p.season && p.season !== season && !(p.wk >= 19 && p.season === season + 1))) continue;
    for (const abbr of [p.away, p.home]) {
      const g = ((s.games[abbr] = s.games[abbr] || {})[p.wk] = s.games[abbr][p.wk] || {});
      // A game's best highlights win: "Game Highlights" over "Highlights" over "Extended Highlights";
      // among equals the newer upload (a re-upload) wins.
      if (p.kind === "highlights" && (g.hlRank || 0) > p.rank) continue;
      if (p.kind === "highlights") g.hlRank = p.rank;
      if (g[p.kind] !== v.id) { g[p.kind] = v.id; added++; }
    }
  }
  const newest = list.map(v => v.published).filter(Boolean).sort().pop();
  if (newest && (!s.scanned || newest > s.scanned)) s.scanned = newest;
  if (key) s.full = true;
  log(`YouTube: ${list.length} videota luettu (${key ? "API" : "syöte"}), ${added} uutta ottelulinkkiä.`);
  return s;
}
