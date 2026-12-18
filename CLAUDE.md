# NFL Gameday Sheets

Peterin NFL-otteluiltasivut kaikille 32 joukkueelle: etusivu, jolta valitaan joukkue (aakkosjärjestys)
tai seuraavan kierroksen ottelu. Joukkueen sivulla on kenttä kokoonpanoineen, pelaajakortit, kauden
otteluohjelma raportteineen, tilastojohtajat ja knoppitiedot. Ottelu avaa molempien joukkueiden sivut
rinnakkain (jaettu näkymä).

- Repo: https://github.com/PeteDePistole/gamedaysheets
- Sivu julkaistaan GitHub Pagesissa (main-haara, juurikansio).
- Vanha Bills-sivu on yhä claude.ai-artifactina: https://claude.ai/code/artifact/3224ce21-a17e-44d0-afc3-39da48c04a8e
  (Billsin päivitystehtävä `trig_01QfcVuca1KrkmR1QuKyRu49` päivittää sitä, ei tätä repoa).

Sovellus on kokonaan englanninkielinen (käyttöliittymä, data, ääneenluku, US-yksiköt ja -päivämäärät).
Kaikki vastaukset Peterille ovat suomeksi. Älä käytä sanaa "mun".

## Tiedostot

| Tiedosto | Sisältö |
|---|---|
| `index.html` | Koko sivu: etusivu, joukkueen sivu ja ottelunäkymä. Ei sisältöä, vaan kaikki tulee datasta. |
| `data/index.json` | Joukkueiden lista (nimi, divisioona, tilanne, värit) ja seuraava kierros. |
| `data/teams/<LYHENNE>.json` | Yhden joukkueen sisältö. Rakenne: `docs/data-schema.md`. |
| `data/teams/BUF.json` | Billsin käsin ylläpidetty data (`meta.curated: true`), generaattori ei koske siihen. |
| `scripts/espn.mjs` | Tekee joukkueiden datan ESPN:n avoimesta rajapinnasta (toimii Nodessa ja selaimessa). |
| `scripts/build-data.mjs` | Ajaa generaattorin ja kirjoittaa `data/`-tiedostot. |
| `scripts/videos.mjs` | Hakee NFL:n YouTube-koosteet ja -ennakot tiedostoon `data/videos.json` (avain: repon secret `YOUTUBE_API_KEY`). |
| `scripts/writeup.mjs` | Tekoäly kirjoittaa viikoittain raportit, ennakot, muutoslistat ja knoppitiedot tiedostoihin `data/writeups/`: ilmainen avoin malli Groqissa (secret `GROQ_API_KEY`) tai Claude (secret `ANTHROPIC_API_KEY`). Työnkulku `Viikkotekstit`. |
| `scripts/enrich.mjs` | Yhdistää viikkotekstit ESPN-dataan ja laskee "What changed" -listan. |
| `.github/workflows/writeup.yml` | Viikkotekstit ti–to aamuisin (ja käsin, myös vain osalle joukkueista). |
| `scripts/check_data.py` | Tarkistaa datan rakenteen. |
| `tests/check-page.js` | Avaa sivut Chromiumissa ja tarkistaa asettelun säännöt alta. |
| `.github/workflows/data.yml` | Hakee datan kolmen tunnin välein ja commitoi muutokset. |
| `.github/workflows/test.yml` | `npm test` jokaisesta pushista ja datapäivityksestä. |
| `docs/update-task.md` | Billsin päivitystehtävän ohje. |
| `favicon.ico`, `icons/`, `manifest.webmanifest` | Biisoni-ikonit: välilehti (läpinäkyvä biisoni), iOS-kotivalikko (`apple-touch-icon.png`, täysi neliö), asennettava sovellus (`icon-192/512.png` pyöristetyin kulmin, `icon-maskable-512.png`) ja etusivun logo (`bison-160.png`). |

## Data

- Muut joukkueet päivittyvät automaattisesti GitHub Actionsissa (`Päivitä data`). Käsin ajo: Actions →
  Päivitä data → Run workflow, tai paikallisesti `npm run build:data` (vaatii Node 20+).
- Hae ennen muutoksia uusin data: `git pull` (botti commitoi dataa kolmen tunnin välein).
- Bills on käsin ylläpidetty. Kun tiedosto merkitään `meta.curated: true`, generaattori ohittaa sen.
  Jos Billsin data halutaan automaattiseksi, poista tiedosto ja aja generaattori.

## Arkkitehtuuri (`index.html`)

- Osoite valitsee näkymän: `#/` etusivu, `#/BUF` joukkue, `#/CHI-BUF` ottelu (vieras-koti).
- `home()` piirtää etusivun kaksi näkymää, `teamPage()` yhden joukkueen, `gamePage()` kaksi rinnakkain
  (alle 1180 px leveällä näytöllä joukkueet vaihdetaan valitsimella).
- `class Sheet` on yhden joukkueen sivu. Kaikki haut on rajattu sen omaan juureen (`this.$`), joten
  sivulla voi olla kaksi rinnakkain. `shell()` runko, `render()` kenttä, varapelaajat ja kortti,
  `games()`/`gdetail()` ottelurivi ja raportti, `leaders()` tilastojohtajat.
- `layout(u, W)` laskee yhden yksikön pystyasettelun pikseleinä; yksi datan y-yksikkö on `S = W*0.0062` px.
- `sizeCard()` mittaa jokaisen pelaajan kortin piilossa ja antaa kortille korkeimman korkeuden.
- Joukkueen värit tulevat datasta (`team.color`, `team.color2`) CSS-muuttujiin `--tc` ja `--acc`.
- Arvot datasta menevät HTML:ään aina `esc()`-funktion kautta.

## Peterin pyytämät säännöt (älä riko)

- Kenttä ei käänny koskaan sivuttain. Hyökkäys etenee aina ylöspäin.
- Kenttä on yhtä korkea hyökkäyksessä, puolustuksessa ja erikoisjoukkueissa (korkeimman mukaan,
  matalampi muodostelma keskitetään). Kenttä on rajattu pelaajiin, ei tyhjää nurmea.
- Pelaajamerkit eivät mene päällekkäin. Alle 48 px merkissä näkyy vain numero (compact-tila).
- Pelaajakortti on samankokoinen kaikilla pelaajilla, myös varapelaajilla.
- Kauden koko otteluohjelma näkyy yhdellä rivillä; kapealla näytöllä rivi vierii sivuttain.
- Ottelukortti avaa raportin (pelattu), ennakon (seuraava) tai ajan ja kanavan (tuleva).
- Raportin ja ennakon otsikon edessä on kaiutinnappi, joka lukee tekstin ääneen englanniksi (selaimen
  puhesynteesi, `Speech` `index.html`:ssä). Uusi painallus pysäyttää lukemisen.
- Raportin alla on NFL:n virallinen koostevideo ja ennakon alla ennakkovideo YouTubesta. Video latautuu
  vasta painettaessa (youtube-nocookie).
- Varapelaajien laatat avaavat pelaajakortin.
- Etusivulla kaksi näkymää: joukkueet aakkosjärjestyksessä ja seuraavan kierroksen ottelut.
  Joukkue avaa yhden joukkueen, ottelu molemmat joukkueet rinnakkain.
- Ei ohje- tai vihjetekstejä (Peter on poistanut mm. "palkki = pisteero", "paina ottelua",
  "Päivitä tiedot painamalla BUF-merkkiä" ja kentän väriselitteet).

## Kun datan rakenne muuttuu

Päivitä samalla `docs/data-schema.md`, `scripts/espn.mjs`, `scripts/check_data.py`,
`docs/update-task.md` ja Billsin päivitystehtävän ohje.
