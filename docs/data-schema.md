# data/teams/<LYHENNE>.json

Yksi tiedosto joukkuetta kohti (`BUF.json`, `WAS.json` …). Billsin tiedosto on käsin kirjoitettu
(`meta.curated: true`); muut tekee `scripts/espn.mjs` ESPN:n datasta (`meta.auto: true`). Automaattisista
tiedostoista puuttuvat `career`, `joined`, `note` ja `changes`, ja linjamiehillä ei ole tilastoja.

Kaikki tekstit englanniksi (amerikanenglanti). Numerot merkkijonoina US-tyyliin (desimaalipiste, tuhaterottimena
pilkku: `"2,527"`), paitsi kentät, jotka on alla merkitty luvuiksi.

## meta
| Kenttä | Tyyppi | Kuvaus |
|---|---|---|
| `updated` | ISO 8601 | Päivityshetki Suomen ajassa, esim. `2026-12-14T19:40:00+02:00`. Sivu tunnistaa uuden datan tästä. |
| `status` | teksti | Esim. `"Before Week 15"`, `"Game in progress"`. |
| `changes` | teksti[] | 2–6 riviä: mitä tässä päivityksessä muuttui. |

`curated: true` = käsin ylläpidetty, generaattori ei kirjoita päälle. `auto: true` = generaattorin tekemä.

## team
`name`, `abbr` (`"BUF"`, näkyy joukkueen merkissä), `division`, `coach`, `season` (luku), `record` (`"11–2"`),
`ppg`, `papg`, `color` ja `color2` (joukkueen päävärit, `"#00338d"`; puuttuessa sivu käyttää Billsin
sinistä ja punaista).

## next
Seuraava ottelu otsikkoon: `week` (luku), `opp`, `title`, `when`, `kick`, `short`.

## games[]
Koko kauden ohjelma aikajärjestyksessä. `wk` (luku), `opp` (vierasottelussa `@`-alku, esim. `"@GB"`).

| Tila | Kentät |
|---|---|
| Vapaaviikko | `bye: true` |
| Pelattu | `pf`, `pa` (luvut), `ot: true` jatkoajalla, `head` (otsikko ≤ ~45 merkkiä), `recap` (4–6 virkettä) |
| Seuraava | `upcoming: true`, `label` (`"SUN 12/13"`), `head` (ei sanaa "Preview"), `preview` (4–6 virkettä), `when`, `kick` |
| Tuleva | `future: true`, `label` (tai `"TBD"`), `when` (`"Sat, Dec 19 · 8:20 PM ET · CBS"`), `kick` |
| Pudotuspelit | kuten yllä + `wk` 19–22 ja `rd`: `"WC"`, `"DIV"`, `"AFC"` tai `"SB"` |

`kick` = aloitusaika UTC-aikana ISO-muodossa (`"2026-12-20T01:20:00Z"`). Sivu näyttää sen avulla katsojan
omaan aikavyöhykkeeseen muunnetun ajan `when`-tekstin ET-ajan perässä. Puuttuu, jos aikaa ei ole vahvistettu.

## players[] (aloittajat)
| Kenttä | Kuvaus |
|---|---|
| `u` | Yksikkö: `"off"`, `"def"` tai `"st"` |
| `n` | Pelinumero (luku) |
| `name`, `short` | Koko nimi; lyhyt nimi merkin reunaan |
| `pos`, `role` | Pelipaikka (`"QB"`) ja kuvaus (`"Quarterback"`); `"KR/PR"` on palauttaja |
| `x`, `y` | Sijainti kentällä (0–100). Pidä ennallaan; uusi aloittaja perii edeltäjänsä paikan. |
| `age`, `ht`, `wt`, `exp` | Ikä, pituus jalkoina ja tuumina (`"6'5"`), paino paunoina, kaudet tämä mukaan lukien (0 = tulokas) |
| `col` | Yliopisto |
| `career[]` | `{t, y, n, x?}`: joukkueen lyhenne, vuodet, kaudet, lisätieto |
| `joined` | Miten tuli Billsiin |
| `st[]` | 3–4 kauden tilastoa `[arvo, selite]` |
| `note` | "Did you know?" -teksti (sivu lisää etuliitteen) |
| `inj` | Loukkaantumisstatus (pois, kun terve) |
| `bk` | Varamies (nimi) |

Sijainnit: linjamiehet ovat 10 yksikön välein vaakasuunnassa, ja samassa sarakkeessa olevien
merkkien välissä on vähintään 16 yksikköä pystysuunnassa. Muuten merkit menevät päällekkäin.

## bench
`{off: [], def: [], st: []}`. Jokainen varapelaaja on objekti samoilla kentillä kuin `players` ilman
`x`, `y` ja `bk`, sekä `desc` = laatassa näkyvä rivi (`"RB · 27 rec, 281 yds"`).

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
| `round` | Seuraava kierros: `label` (`"Week 15"`), `week`, `type` (2 = runkosarja, 3 = pudotuspelit), `bye` (vapaalla olevat) ja `games[]` |
| `round.games[]` | `date` (ISO; sivu näyttää päivän ja ajan katsojan aikavyöhykkeessä), `tbd: true` jos aikaa ei ole vahvistettu, `away`, `home`, `tv`, `state` (`pre`/`in`/`post`), pelatuissa ja käynnissä olevissa `as`, `hs` ja `detail` |

# data/videos.json

NFL:n virallisen YouTube-kanavan (youtube.com/@NFL) ottelukoosteet ja -ennakot. `scripts/videos.mjs`
tekee tiedoston datan rakentamisen yhteydessä, ja sivu näyttää videot ottelupaneelissa: koosteen
raportin alla ja ennakon ennakon alla. Koska videot haetaan joukkueen ja viikon mukaan, myös
käsin ylläpidetty Billsin data saa videonsa.

| Kenttä | Kuvaus |
|---|---|
| `season` | Kausi |
| `games` | `{ "BUF": { "14": { "highlights": "<videotunnus>", "preview": "<videotunnus>" } } }`; viikot 19–22 ovat pudotuspelit |
| `scanned` | Uusimman luetun videon julkaisuaika |
| `full` | `true`, kun koko kausi on luettu API-avaimella |
| `parser` | Otsikkotunnistuksen versio; kun se vaihtuu, seuraava ajo lukee koko kauden uudelleen |
| `games.<joukkue>.<viikko>.hlRank` | Koosteen laatu: 3 = "Game Highlights", 2 = "Highlights", 1 = "Extended Highlights"; parempi voittaa |

Videot tunnistetaan otsikosta: `"Buffalo Bills vs Green Bay Packers Game Highlights | 2026 NFL Season Week 14"`
ja `"Cleveland Browns vs New York Giants | 2026 Week 15 Game Preview"`. API-avaimella (`YOUTUBE_API_KEY`)
haku lukee koko kauden; ilman avainta vain kanavan 15 uusinta videota.

# data/writeups/<LYHENNE>.json

Tekoälyn viikoittain kirjoittamat tekstit automaattisille joukkueille (`scripts/writeup.mjs`, työnkulku
`Viikkotekstit` ti–to aamuisin). Moottori valitaan avaimesta: `GROQ_API_KEY` = ilmainen avoin malli
Groqissa (`openai/gpt-oss-120b`, vain ESPN:n tiedot, joukkue kerrallaan ilmaisen päivärajan puitteissa;
loput kirjoitetaan seuraavana aamuna), `ANTHROPIC_API_KEY` = Claude verkkohaulla (maksullinen, voittaa jos
molemmat on asetettu). Jo tälle viikolle kirjoitettu joukkue ohitetaan, ellei ajoa käynnistetä valinnalla force. `scripts/enrich.mjs` yhdistää ne
joukkueen dataan jokaisella datan päivityksellä. Billsin käsin ylläpidettyä dataa ne eivät koske.

| Kenttä | Kuvaus |
|---|---|
| `season`, `written`, `model` | Kausi, kirjoitusaika ja malli |
| `forWeek` | Viikko, jota ennen tekstit kirjoitettiin. Muutoslista, knoppitiedot ja loukkaantumisten tarkennukset näkyvät vain, kun `next.week` on sama |
| `games.<viikko>` | `{ head, recap: [kappaleet] }`: korvaa ESPN:n lyhyen raportin; vanhat viikot säilyvät |
| `preview` | `{ wk, head, text: [kappaleet] }`: korvaa seuraavan ottelun ennakon, kun viikko täsmää |
| `changes` | "What changed" -lista (`meta.changes`) |
| `trivia` | `[[arvo, selite]]`: lisätään knoppitietojen alkuun (yhteensä enintään 9) |
| `players.<nimi>` | `{ note, inj }`: `note` = "Did you know?" -teksti, `inj` = loukkaantumisen tarkennus (vain kun ESPN listaa pelaajan) |

Ilman viikkotekstiä `meta.changes` lasketaan automaattisesti edellisestä tiedostosta (uudet tulokset ja
loukkaantumislistan muutokset). Automaattisten joukkueiden otteluissa on lisäksi ESPN:n ottelutunnus `id`,
ja loukkaantumistilan perässä on vamman laatu ("Questionable · Knee").
