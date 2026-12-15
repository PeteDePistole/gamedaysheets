# data/teams/<LYHENNE>.json

Yksi tiedosto joukkuetta kohti (`BUF.json`, `WAS.json` …). Billsin tiedosto on käsin kirjoitettu
(`meta.curated: true`); muut tekee `scripts/espn.mjs` ESPN:n datasta (`meta.auto: true`). Automaattisista
tiedostoista puuttuvat `career`, `joined`, `note` ja `changes`, ja linjamiehillä ei ole tilastoja.

Kaikki tekstit suomeksi. Numerot merkkijonoina suomalaisittain (desimaalipilkku, tuhaterottimena
välilyönti: `"2 527"`), paitsi kentät, jotka on alla merkitty luvuiksi.

## meta
| Kenttä | Tyyppi | Kuvaus |
|---|---|---|
| `updated` | ISO 8601 | Päivityshetki Suomen ajassa, esim. `2026-12-14T19:40:00+02:00`. Sivu tunnistaa uuden datan tästä. |
| `status` | teksti | Esim. `"Ennen viikon 15 ottelua"`, `"Ottelu käynnissä"`. |
| `changes` | teksti[] | 2–6 riviä: mitä tässä päivityksessä muuttui. |

`curated: true` = käsin ylläpidetty, generaattori ei kirjoita päälle. `auto: true` = generaattorin tekemä.

## team
`name`, `abbr` (`"BUF"`, näkyy joukkueen merkissä), `division`, `coach`, `season` (luku), `record` (`"11–2"`),
`ppg`, `papg`, `color` ja `color2` (joukkueen päävärit, `"#00338d"`; puuttuessa sivu käyttää Billsin
sinistä ja punaista).

## next
Seuraava ottelu otsikkoon: `week` (luku), `opp`, `title`, `when`, `short`.

## games[]
Koko kauden ohjelma aikajärjestyksessä. `wk` (luku), `opp` (vierasottelussa `@`-alku, esim. `"@GB"`).

| Tila | Kentät |
|---|---|
| Vapaaviikko | `bye: true` |
| Pelattu | `pf`, `pa` (luvut), `ot: true` jatkoajalla, `head` (otsikko ≤ ~45 merkkiä), `recap` (4–6 virkettä) |
| Seuraava | `upcoming: true`, `label` (`"SU 13.12."`), `head` (ei sanaa "Ennakko"), `preview` (4–6 virkettä) |
| Tuleva | `future: true`, `label` (tai `"AVOIN"`), `when` (`"La 19.12. · 20.20 ET = su 03.20 Suomen aikaa · CBS"`) |
| Pudotuspelit | kuten yllä + `wk` 19–22 ja `rd`: `"WC"`, `"DIV"`, `"AFC"` tai `"SB"` |

## players[] (aloittajat)
| Kenttä | Kuvaus |
|---|---|
| `u` | Yksikkö: `"off"`, `"def"` tai `"st"` |
| `n` | Pelinumero (luku) |
| `name`, `short` | Koko nimi; lyhyt nimi merkin reunaan |
| `pos`, `role` | Pelipaikka (`"QB"`) ja kuvaus (`"Pelinrakentaja"`); `"KR/PR"` on palauttaja |
| `x`, `y` | Sijainti kentällä (0–100). Pidä ennallaan; uusi aloittaja perii edeltäjänsä paikan. |
| `age`, `ht`, `wt`, `exp` | Ikä, pituus jalkoina ja tuumina (`"6'5"`), paino paunoina, kaudet tämä mukaan lukien (0 = tulokas) |
| `col` | Yliopisto |
| `career[]` | `{t, y, n, x?}`: joukkueen lyhenne, vuodet, kaudet, lisätieto |
| `joined` | Miten tuli Billsiin |
| `st[]` | 3–4 kauden tilastoa `[arvo, selite]` |
| `note` | "Tiesitkö?"-teksti |
| `inj` | Loukkaantumisstatus (pois, kun terve) |
| `bk` | Varamies (nimi) |

Sijainnit: linjamiehet ovat 10 yksikön välein vaakasuunnassa, ja samassa sarakkeessa olevien
merkkien välissä on vähintään 16 yksikköä pystysuunnassa. Muuten merkit menevät päällekkäin.

## bench
`{off: [], def: [], st: []}`. Jokainen varapelaaja on objekti samoilla kentillä kuin `players` ilman
`x`, `y` ja `bk`, sekä `desc` = laatassa näkyvä rivi (`"RB · 27 koppia, 281 jaardia"`).

## leaders, kpis, trivia, sources
- `leaders.receiving`, `leaders.rushing`: `[nimi, jaardit (luku)]`
- `kpis`: `[arvo, selite]`
- `trivia`: `[iso luku, teksti]`
- `sources`: lähteet yhtenä tekstinä

# data/index.json

Etusivun data, jonka `scripts/build-data.mjs` kirjoittaa.

| Kenttä | Kuvaus |
|---|---|
| `updated`, `season` | Päivityshetki (ISO 8601, Suomen aika) ja kausi |
| `teams[]` | `abbr`, `name`, `short`, `location`, `division`, `record`, `standing`, `color`, `color2`, `curated` (vain käsin ylläpidetyillä). Aakkosjärjestyksessä nimen mukaan. |
| `round` | Seuraava kierros: `label` (`"Viikko 15"`), `week`, `type` (2 = runkosarja, 3 = pudotuspelit), `bye` (vapaalla olevat) ja `games[]` |
| `round.games[]` | `date` (ISO), `day` (`"Su 21.12."`) ja `time` (`"03.20"`) Suomen aikaa, `away`, `home`, `tv`, `state` (`pre`/`in`/`post`), pelatuissa ja käynnissä olevissa `as`, `hs` ja `detail` |
