# NFL Gameday Sheets

NFL-joukkueiden otteluiltasivut englanniksi. Etusivulta valitaan joukkue aakkosjärjestyksestä tai
seuraavan kierroksen ottelu. Joukkueen sivulla on kenttä kokoonpanoineen, pelaajakortit, koko kauden
otteluohjelma raportteineen ja ennakkoineen sekä tilastojohtajat. Ottelu avaa molemmat joukkueet
rinnakkain.

Muiden joukkueiden data haetaan automaattisesti ESPN:n avoimesta rajapinnasta GitHub Actionsissa
kolmen tunnin välein. Buffalo Billsin data on käsin kirjoitettu (`data/teams/BUF.json`).

## Rakenne

```
index.html              sivu (etusivu, joukkue, ottelu)
data/index.json         joukkueet ja seuraava kierros
data/teams/*.json       joukkueiden sisältö
scripts/espn.mjs        datan generaattori (ESPN → muoto, docs/data-schema.md)
scripts/build-data.mjs  generaattorin ajo, kirjoittaa data/
scripts/check_data.py   datan tarkistus
tests/check-page.js     sivun asettelutesti (Playwright)
.github/workflows/      datan päivitys ja testit
```

## Paikallisesti

```
npm install
npx playwright install chromium
npm run build:data     # hakee tuoreen datan (Node 20+)
npm test
npm run serve          # http://localhost:8000/
```

`npm test` tarkistaa datan ja avaa etusivun, Billsin, yhden automaattisen joukkueen ja yhden ottelun
kahdella näytön leveydellä: kenttä on yhtä korkea joka välilehdellä, pelaajamerkit eivät mene
päällekkäin, pelaajakortit ovat samankokoisia, ottelurivi mahtuu yhdelle riville ja ottelunäkymässä
joukkueet ovat rinnakkain.
