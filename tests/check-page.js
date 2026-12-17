// Opens index.html in Chromium and checks the layout rules Peter asked for (CLAUDE.md): the front
// page lists all teams and the next round; on every team sheet the field has one height for all
// three tabs, medallions never overlap, every player card has one height, the whole season is on one
// row on a wide screen and the game panels open; a game opens both teams' sheets side by side.
// Usage: node tests/check-page.js        (needs Playwright: npm install && npx playwright install chromium)
const http = require("http");
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const ROOT = path.resolve(__dirname, "..");
const TYPES = { ".html": "text/html; charset=utf-8", ".json": "application/json; charset=utf-8" };
const failures = [];
const fail = (where, msg) => failures.push(`${where}: ${msg}`);
const readJson = rel => JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8"));
const INDEX = readJson("data/index.json");

function serve() {
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/^\/+/, "") || "index.html";
    const file = path.join(ROOT, rel);
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(ok => server.listen(0, "127.0.0.1", () => ok(server)));
}

async function open(browser, url, width, where) {
  const page = await browser.newPage({ viewport: { width, height: 1000 } });
  page.on("pageerror", e => fail(where, `JS-virhe: ${e.message}`));
  // The Google Fonts stylesheet is not needed for layout checks and may be unreachable offline.
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto(url);
  return page;
}

// All checks for one team sheet; `S` is a selector for the sheet's root element.
async function checkSheet(page, S, abbr, where, width) {
  const data = readJson(`data/teams/${abbr}.json`);
  where = `${where} ${abbr}`;
  await page.waitForSelector(`${S} .field .p`, { timeout: 10000 });

  const heights = {};
  for (const unit of ["off", "def", "st"]) {
    await page.click(`${S} .tab[data-unit="${unit}"]`);
    const r = await page.$eval(S, root => {
      const f = root.querySelector(".field").getBoundingClientRect();
      const ps = [...root.querySelectorAll(".field .p")].map(e => e.getBoundingClientRect());
      let overlaps = 0, outside = 0;
      for (const a of ps) if (a.top < f.top - 1 || a.bottom > f.bottom + 1 || a.left < f.left - 1 || a.right > f.right + 1) outside++;
      for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) {
        const a = ps[i], b = ps[j];
        if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) overlaps++;
      }
      return { h: Math.round(f.height), n: ps.length, overlaps, outside };
    });
    heights[unit] = r.h;
    const expected = data.players.filter(p => p.u === unit).length;
    if (r.n !== expected) fail(where, `${unit}: kentällä ${r.n} pelaajaa, datassa ${expected}`);
    if (r.overlaps) fail(where, `${unit}: ${r.overlaps} pelaajamerkkiparia päällekkäin`);
    if (r.outside) fail(where, `${unit}: ${r.outside} merkkiä kentän ulkopuolella`);
  }
  if (new Set(Object.values(heights)).size !== 1) fail(where, `kentän korkeus vaihtelee välilehdittäin: ${JSON.stringify(heights)}`);

  // Player cards: every starter and bench player gives the same card height, nothing scrolls.
  const cardHeights = new Set();
  let cards = 0;
  for (const unit of ["off", "def", "st"]) {
    await page.click(`${S} .tab[data-unit="${unit}"]`);
    const targets = [
      ...(await page.$$eval(`${S} .field .p`, (es, S) => es.map(e => `${S} .field .p[data-n="${e.dataset.n}"]`), S)),
      ...(await page.$$eval(`${S} .bench button.b`, (es, S) => es.map(e => `${S} .bench button.b[data-bn="${e.dataset.bn}"]`), S)),
    ];
    for (const sel of targets) {
      // Dispatch the click directly: an overlapping medallion (already reported above) would
      // otherwise block a real pointer click and stop the whole run.
      await page.$eval(sel, e => e.click());
      const c = await page.$eval(S, root => {
        const card = root.querySelector(".card"), body = card.querySelector(".card-body");
        return { h: Math.round(card.getBoundingClientRect().height), scroll: body.scrollHeight > body.clientHeight + 1, name: card.querySelector("h3").textContent };
      });
      cards++; cardHeights.add(c.h);
      if (c.scroll) fail(where, `pelaajakortin sisältö ei mahdu: ${c.name}`);
    }
  }
  if (cardHeights.size !== 1) fail(where, `pelaajakorttien korkeudet vaihtelevat: ${[...cardHeights].join(", ")}`);

  // Season strip: every game on one row, no clipped text; on a wide sheet no sideways scrolling.
  const strip = await page.$eval(`${S} .games`, el => {
    const cs = [...el.children];
    return {
      n: cs.length, w: el.clientWidth,
      rows: new Set(cs.map(c => Math.round(c.getBoundingClientRect().top))).size,
      overflow: el.scrollWidth > el.clientWidth + 1,
      clipped: cs.filter(c => [...c.children].some(k => k.scrollWidth > c.clientWidth + 1)).map(c => c.textContent.trim().slice(0, 10)),
    };
  });
  if (strip.n !== data.games.length) fail(where, `ottelurivillä ${strip.n} korttia, datassa ${data.games.length}`);
  if (strip.rows !== 1) fail(where, `ottelurivi jakautuu ${strip.rows} riville`);
  if (strip.clipped.length) fail(where, `ottelukorttien teksti leikkaantuu: ${strip.clipped.join(", ")}`);
  if (width >= 1200 && strip.w >= 1000 && strip.overflow) fail(where, "ottelurivi ei mahdu leveälle näytölle");

  // Game panels: every clickable card opens a panel with text.
  const wks = await page.$$eval(`${S} .games button.g`, es => es.map(e => e.dataset.wk));
  for (const wk of wks) {
    await page.click(`${S} .games button.g[data-wk="${wk}"]`);
    const ok = await page.$eval(`${S} .gd`, g => !g.hidden && g.innerText.trim().length > 20);
    if (!ok) fail(where, `viikon ${wk} paneeli ei avaudu`);
    await page.click(`${S} .games button.g[data-wk="${wk}"]`);
  }
  const played = data.games.filter(g => g.pf != null).length;
  if (wks.length < played) fail(where, `vain ${wks.length} ottelukorttia avautuu, pelattuja ${played}`);

  console.log(`${where}: kenttä ${heights.off}px, ${cards} pelaajakorttia (${[...cardHeights].join("/")}px), ` +
              `${strip.n} ottelua, ${wks.length} avattavaa`);
}

async function checkHome(browser, base, width) {
  const where = `${width}px etusivu`;
  const page = await open(browser, base + "/index.html#/", width, where);
  await page.waitForSelector(".tab[data-view]", { timeout: 10000 });
  await page.click('.tab[data-view="teams"]');
  const tiles = await page.$$eval("#view a.tm", es => es.map(e => e.getAttribute("href")));
  if (tiles.length !== 32) fail(where, `joukkueita ${tiles.length}, odotus 32`);
  const names = await page.$$eval("#view a.tm b", es => es.map(e => e.textContent));
  if (names.join("|") !== [...names].sort((a, b) => a.localeCompare(b, "en")).join("|")) fail(where, "joukkueet eivät ole aakkosjärjestyksessä");
  await page.click('.tab[data-view="round"]');
  const games = await page.$$eval("#view a.mg", es => es.map(e => e.getAttribute("href")));
  if (games.length !== INDEX.round.games.length) fail(where, `kierroksen otteluita ${games.length}, datassa ${INDEX.round.games.length}`);
  console.log(`${where}: ${tiles.length} joukkuetta, ${games.length} ottelua (${INDEX.round.label})`);
  await page.close();
}

async function checkTeam(browser, base, width, abbr) {
  const where = `${width}px`;
  const page = await open(browser, `${base}/index.html#/${abbr}`, width, where);
  await checkSheet(page, ".sheet", abbr, where, width);
  await page.close();
}

async function checkGame(browser, base, width, g) {
  const where = `${width}px ottelu ${g.away}@${g.home}`;
  const page = await open(browser, `${base}/index.html#/${g.away}-${g.home}`, width, where);
  await page.waitForSelector(".split > .sheet", { timeout: 10000 });
  if (width >= 1180) {
    const side = await page.$$eval(".split > .sheet", es => es.map(e => e.getBoundingClientRect()).map(r => [Math.round(r.left), Math.round(r.top), Math.round(r.width)]));
    if (side.length !== 2 || side[0][0] >= side[1][0] || Math.abs(side[0][1] - side[1][1]) > 2) fail(where, `joukkueet eivät ole rinnakkain: ${JSON.stringify(side)}`);
    await checkSheet(page, ".split > .sheet:nth-child(1)", g.away, where, width);
    await checkSheet(page, ".split > .sheet:nth-child(2)", g.home, where, width);
  } else {
    await checkSheet(page, ".split > .sheet:nth-child(1)", g.away, where, width);
    await page.click('[data-pick="1"]');
    const vis = await page.$$eval(".split > .sheet", es => es.map(e => e.offsetParent !== null));
    if (vis.join() !== "false,true") fail(where, `valitsin ei vaihda joukkuetta: ${vis.join()}`);
    await checkSheet(page, ".split > .sheet:nth-child(2)", g.home, where, width);
  }
  await page.close();
}

(async () => {
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  const auto = INDEX.teams.find(t => !t.curated).abbr;
  const game = INDEX.round.games.find(g => g.home === "BUF" || g.away === "BUF") || INDEX.round.games[0];
  const runs = [
    ["etusivu", w => checkHome(browser, base, w), [1200, 430]],
    ["BUF", w => checkTeam(browser, base, w, "BUF"), [1200, 430]],
    [auto, w => checkTeam(browser, base, w, auto), [1200, 430]],
    ["ottelu", w => game ? checkGame(browser, base, w, game) : null, [1600, 430]],
  ];
  try {
    for (const [name, run, widths] of runs) for (const w of widths) {
      try { await run(w); }
      catch (e) { fail(`${w}px ${name}`, `tarkistus keskeytyi: ${String(e.message || e).split("\n")[0]}`); }
    }
  } finally {
    await browser.close();
    server.close();
  }
  if (failures.length) {
    console.error("\nEPÄONNISTUI:\n- " + failures.join("\n- "));
    process.exit(1);
  }
  console.log("Sivun tarkistukset OK");
})().catch(e => { console.error(e); process.exit(1); });
