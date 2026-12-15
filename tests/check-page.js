// Opens index.html in Chromium at a wide and a phone width and checks the layout rules Peter asked
// for (CLAUDE.md): one field height for all three tabs, no overlapping medallions, one height for
// every player card, the whole season on one row on a wide screen, and working game panels.
// Usage: node tests/check-page.js        (needs Playwright: npm install && npx playwright install chromium)
const http = require("http");
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");

const ROOT = path.resolve(__dirname, "..");
const TYPES = { ".html": "text/html; charset=utf-8", ".json": "application/json; charset=utf-8" };
const failures = [];
const fail = (where, msg) => failures.push(`${where}: ${msg}`);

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

async function checkWidth(browser, base, width) {
  const where = `${width}px`;
  const page = await browser.newPage({ viewport: { width, height: 1000 } });
  page.on("pageerror", e => fail(where, `JS-virhe: ${e.message}`));
  // The Google Fonts stylesheet is not needed for layout checks and may be unreachable offline.
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto(base + "/index.html");
  await page.waitForSelector("#field .p", { timeout: 10000 });
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, "bills-data.json"), "utf8"));

  // Field: same height on every tab, medallions inside the field and never overlapping.
  const heights = {};
  for (const unit of ["off", "def", "st"]) {
    await page.click(`.tab[data-unit="${unit}"]`);
    const r = await page.evaluate(() => {
      const f = document.getElementById("field").getBoundingClientRect();
      const ps = [...document.querySelectorAll("#field .p")].map(e => e.getBoundingClientRect());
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
    await page.click(`.tab[data-unit="${unit}"]`);
    const targets = [
      ...(await page.$$eval("#field .p", es => es.map(e => `#field .p[data-n="${e.dataset.n}"]`))),
      ...(await page.$$eval("#bench button.b", es => es.map(e => `#bench button.b[data-bn="${e.dataset.bn}"]`))),
    ];
    for (const sel of targets) {
      // Dispatch the click directly: an overlapping medallion (already reported above) would
      // otherwise block a real pointer click and stop the whole run.
      await page.$eval(sel, e => e.click());
      const c = await page.evaluate(() => {
        const card = document.getElementById("card"), body = card.querySelector(".card-body");
        return { h: Math.round(card.getBoundingClientRect().height), scroll: body.scrollHeight > body.clientHeight + 1, name: card.querySelector("h3").textContent };
      });
      cards++; cardHeights.add(c.h);
      if (c.scroll) fail(where, `pelaajakortin sisältö ei mahdu: ${c.name}`);
    }
  }
  if (cardHeights.size !== 1) fail(where, `pelaajakorttien korkeudet vaihtelevat: ${[...cardHeights].join(", ")}`);

  // Season strip: every game on one row, no clipped text; on a wide screen no sideways scrolling.
  const strip = await page.evaluate(() => {
    const el = document.getElementById("games"), cs = [...el.children];
    return {
      n: cs.length,
      rows: new Set(cs.map(c => Math.round(c.getBoundingClientRect().top))).size,
      overflow: el.scrollWidth > el.clientWidth + 1,
      clipped: cs.filter(c => [...c.children].some(k => k.scrollWidth > c.clientWidth + 1)).map(c => c.textContent.trim().slice(0, 10)),
    };
  });
  if (strip.n !== data.games.length) fail(where, `ottelurivillä ${strip.n} korttia, datassa ${data.games.length}`);
  if (strip.rows !== 1) fail(where, `ottelurivi jakautuu ${strip.rows} riville`);
  if (strip.clipped.length) fail(where, `ottelukorttien teksti leikkaantuu: ${strip.clipped.join(", ")}`);
  if (width >= 1200 && strip.overflow) fail(where, "ottelurivi ei mahdu leveälle näytölle");

  // Game panels: every clickable card opens a panel with text.
  const wks = await page.$$eval("#games button.g", es => es.map(e => e.dataset.wk));
  for (const wk of wks) {
    await page.click(`#games button.g[data-wk="${wk}"]`);
    const ok = await page.evaluate(() => { const g = document.getElementById("gd"); return !g.hidden && g.innerText.trim().length > 20; });
    if (!ok) fail(where, `viikon ${wk} paneeli ei avaudu`);
    await page.click(`#games button.g[data-wk="${wk}"]`);
  }

  console.log(`${where}: kenttä ${heights.off}px kaikilla välilehdillä, ${cards} pelaajakorttia (${[...cardHeights].join("/")}px), ` +
              `${strip.n} ottelua, ${wks.length} avattavaa`);
  await page.close();
}

(async () => {
  const server = await serve();
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch();
  try {
    for (const w of [1200, 430]) {
      try { await checkWidth(browser, base, w); }
      catch (e) { fail(`${w}px`, `tarkistus keskeytyi: ${String(e.message || e).split("\n")[0]}`); }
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
