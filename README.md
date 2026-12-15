# Bills Gameday Sheet

Buffalo Billsin otteluiltasivu suomeksi: kenttä kokoonpanoineen, pelaajakortit, koko kauden
otteluohjelma raportteineen ja ennakkoineen, tilastojohtajat ja knoppitiedot.

Sivu on julkaistu claude.ai-artifactina. Sivun BUF-merkki käynnistää Clauden ajastetun tehtävän,
joka hakee verkosta tuoreet tiedot ja julkaisee ne sivulle.

## Rakenne

```
index.html          sivu (rakenne, tyylit, renderöinti)
bills-data.json     kaikki sisältö
docs/               datan rakenne ja päivitystehtävän ohje
scripts/            datan tarkistus
tests/              sivun asettelutesti (Playwright)
.claude/commands/   Claude Coden komennot /synkronoi ja /julkaise
CLAUDE.md           ohjeet Claude Codelle
```

## Tarkistukset

```
npm install
npx playwright install chromium
npm test
```

`npm test` tarkistaa datan rakenteen ja avaa sivun kahdella näytön leveydellä: kenttä on yhtä korkea
joka välilehdellä, pelaajamerkit eivät mene päällekkäin, pelaajakortit ovat samankokoisia ja
ottelurivi mahtuu leveällä näytöllä yhdelle riville.

Sivua voi katsoa paikallisesti millä tahansa staattisella palvelimella, esim.
`python3 -m http.server` ja selaimella `http://localhost:8000/`. BUF-päivitys toimii vain claude.ai:ssa.
