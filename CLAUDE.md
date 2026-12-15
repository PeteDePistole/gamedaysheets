# Bills Gameday Sheet

Peterin Buffalo Bills -otteluiltasivu: kenttä kokoonpanoineen, pelaajakortit, kauden otteluohjelma
raportteineen, tilastojohtajat ja knoppitiedot. Sivu on julkaistu claude.ai-artifactina:

- Live-sivu: https://claude.ai/code/artifact/3224ce21-a17e-44d0-afc3-39da48c04a8e
- Päivitystehtävä (Claude-ajastettu tehtävä, käynnistyy vain BUF-merkistä): `trig_01QfcVuca1KrkmR1QuKyRu49`

Kaikki käyttöliittymän tekstit ja kaikki vastaukset Peterille ovat suomeksi. Älä käytä sanaa "mun".

## Tiedostot

| Tiedosto | Sisältö |
|---|---|
| `index.html` | Koko sivu: rakenne, tyylit ja renderöinti. Ei sisältöä, vaan kaikki tulee datasta. |
| `bills-data.json` | Kaikki sisältö. Rakenne: `docs/data-schema.md`. |
| `docs/update-task.md` | BUF-päivitystehtävän ohje sanasta sanaan ja tehtävän ylläpito. |
| `scripts/check_data.py` | Tarkistaa datan rakenteen. |
| `tests/check-page.js` | Avaa sivun Chromiumissa ja tarkistaa asettelun säännöt alta. |

## Mistä data on tuoreinta

Artifact on totuus. BUF-tehtävä päivittää `bills-data.json`-tiedostoa suoraan artifactiin, ei tähän
repoon. Ennen kuin muutat mitään, hae julkaistut tiedostot artifactista (`/synkronoi`), muuten
julkaisu voi kirjoittaa uudemman datan yli.

## Julkaisu artifactiin

Julkaisu vaatii Artifact-työkalun, joka on Clauden pilvi-istunnoissa (claude.ai). Pelkässä Claude
Code -päätteessä muokkaa, testaa ja commitoi, ja julkaise sitten claude.ai:n kautta.

1. `npm test` ja korjaa virheet.
2. Artifact `read` ilman `path`-kenttää (sivu lasketaan luetuksi).
3. Artifact `publish`: `url` = live-sivu, `file_path` = `index.html`,
   `files` = `{"bills-data.json": "bills-data.json"}` vain, jos data muuttui.
4. Älä anna `capabilities`-, `icon`- tai `contract`-kenttää. Kun `capabilities` jätetään pois, sivun
   `mcp`-oikeus (Claude Code Remote / `fire_trigger`) säilyy ja BUF-merkki toimii.
5. Jos julkaisu hylätään uudemman version takia, yhdistä muutoksesi siihen ja julkaise uudelleen.

## Arkkitehtuuri (`index.html`)

- `shell()` piirtää sivun rungon, `render()` kentän, varapelaajat ja pelaajakortin, `games()` ja
  `gdetail()` ottelurivin ja raporttipaneelin, `leaders()` tilastojohtajat.
- `layout(u, W)` laskee yhden yksikön (off/def/st) pystyasettelun pikseleinä. Kenttä rajataan
  pelaajiin; yksi datan y-yksikkö on `S = W*0.0062` px.
- `sizeCard()` mittaa jokaisen pelaajan kortin piilossa ja antaa kortille korkeimman korkeuden.
- `refresh()` käynnistää päivitystehtävän: `claude.use("mcp")` → `callTool("Claude Code Remote",
  "fire_trigger", {trigger_id: REFRESH_TASK})`. Sivu kyselee sen jälkeen `bills-data.json`-tiedostoa
  45 s välein 20 minuuttia ja piirtää uuden datan, kun `meta.updated` vaihtuu.
- Arvot datasta menevät HTML:ään aina `esc()`-funktion kautta.

## Peterin pyytämät säännöt (älä riko)

- Kenttä ei käänny koskaan sivuttain. Hyökkäys etenee aina ylöspäin.
- Kenttä on yhtä korkea hyökkäyksessä, puolustuksessa ja erikoisjoukkueissa (korkeimman mukaan,
  matalampi muodostelma keskitetään). Kenttä on rajattu pelaajiin, ei tyhjää nurmea.
- Pelaajamerkit eivät mene päällekkäin. Alle 48 px merkissä näkyy vain numero (compact-tila).
- Pelaajakortti on samankokoinen kaikilla pelaajilla, myös varapelaajilla.
- Kauden koko otteluohjelma näkyy yhdellä rivillä; kapealla näytöllä rivi vierii sivuttain.
- Ottelukortti avaa raportin (pelattu), ennakon (seuraava) tai ajan ja kanavan (tuleva).
- Varapelaajien laatat avaavat pelaajakortin.
- BUF-merkki on päivityspainike.
- Ei ohje- tai vihjetekstejä (Peter on poistanut mm. "palkki = pisteero", "paina ottelua",
  "Päivitä tiedot painamalla BUF-merkkiä" ja kentän väriselitteet).

## Kun datan rakenne muuttuu

Päivitä samalla `docs/data-schema.md`, `scripts/check_data.py`, `docs/update-task.md` ja itse
päivitystehtävän ohje (`update_trigger`, Claude Code Remote). Muuten seuraava BUF-päivitys voi
pudottaa uudet kentät pois.
