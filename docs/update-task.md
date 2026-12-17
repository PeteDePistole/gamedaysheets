# Billsin päivitystehtävä

Billsin data (`data/teams/BUF.json`) on käsin kirjoitettu: otteluraportit, ennakot, pelaajien urat ja
knoppitiedot. Sen päivittää Clauden pilvitehtävä, joka hakee verkosta tuoreet tiedot ja commitoi
tiedoston GitHubiin (`main`). GitHub Pages julkaisee muutoksen muutamassa minuutissa. Muiden
joukkueiden data tulee ESPN:stä automaattisesti (`.github/workflows/data.yml`), eikä tämä tehtävä
koske niihin.

- GitHub-tehtävä: ei vielä luotu. Kun se on luotu, kirjaa tunnus tähän.
- Vaatii, että Clauden GitHub-sovellus on asennettu repoon PeteDePistole/gamedaysheets ja että sillä
  on kirjoitusoikeus, jotta pilviajo voi pushata `main`-haaraan.
- Vanha artifact-tehtävä `trig_01QfcVuca1KrkmR1QuKyRu49` (Bills Gameday Sheet – tietojen päivitys)
  päivittää yhä vanhaa artifactia ja käynnistyy sen BUF-merkistä. Sen ohje on tämän tiedoston lopussa.

## Ylläpito

- Tila ja ajot: RemoteTrigger `get` / `list_runs` / `get_run_log`.
- Ohjeen muutos: RemoteTrigger `update`. Pidä tämä tiedosto samassa tahdissa.
- Kun datan rakenne muuttuu, päivitä ohje samalla (ks. CLAUDE.md).

## GitHub-tehtävän ohje sanasta sanaan

Sivu on englanninkielinen, joten ohje on englanniksi ja tehtävä kirjoittaa datan englanniksi.
Vain lopun yhteenveto Peterille on suomeksi.

```text
Update the Buffalo Bills data of Peter's NFL Gameday Sheets site (file data/teams/BUF.json in the repo PeteDePistole/gamedaysheets) with current information and push it to main. Do the whole job without asking anything.

Edit only data/teams/BUF.json. Do not change any other file: the other teams' data comes from ESPN automatically.

1. Prepare:
   - git checkout main && git pull --rebase
   - Read data/teams/BUF.json and docs/data-schema.md.
   - Get the current time: TZ=Europe/Helsinki date -Iseconds

2. Research the Bills' current situation on the web (WebSearch, WebFetch). Sources: ESPN, CBS Sports, AP (e.g. AP game stories in local papers), Pro Football Network, buffalobills.com (also buffalobills.com/team/stats and buffalobills.com/schedule/2026/), NFL.com (also nfl.com/schedules/2026/by-team/buffalo-bills), Wikipedia and Bills On SI. Confirm numbers from two sources whenever possible:
   - games played and results, record, points scored and allowed per game
   - for every newly played game: how it unfolded, the deciding plays, key stats for both teams, turnovers, injuries
   - next game: opponent and its record and form, injuries, key matchups, betting line (spread and over/under), kickoff time in ET, TV network
   - rest of the schedule: dates, kickoff times and networks (including flex moves and the Week 18 schedule once released) and playoff games once known
   - starting lineup, backups and depth chart (offense 11, defense 11, special teams LS, P, K, KR/PR), injury statuses
   - players' season stats, stat leaders (receiving and rushing yards), team numbers and interesting facts
   If a game is in progress, do not record a partial score as final. Set meta.status to "Game in progress" and update only confirmed facts.

3. Update the JSON with exactly the same structure and fields as the current file. All text is natural American English, written like an ESPN or AP sportswriter.
   - meta.curated stays true (otherwise the automatic ESPN build overwrites the file).
   - meta.updated = now, ISO 8601 in Finnish time (e.g. 2026-11-27T09:15:00+02:00).
   - meta.status = short state, e.g. "After Week 12" or "Before Week 13".
   - meta.changes = 2–6 short lines on what changed in this update: results, injuries, lineup changes, big stat changes and schedule changes. If nothing changed, write ["No changes since the last update"].
   - team: record, ppg and papg (decimal point, e.g. "30.0"). Keep color and color2 if present.
   - games: the whole season in order. An away game's opp starts with @, a bye week is bye:true.
     • Played game: pf, pa, ot:true if needed, plus head and recap. head = short headline (at most about 45 characters, e.g. "Bass drills 57-yarder as time expires"). recap = a 4–6 sentence game story: how it unfolded, the deciding plays and moments, key stats for both teams and significant injuries. Keep earlier games' head and recap as they are; write them only for new games and fix old ones only if they contain an error.
     • Next game: upcoming:true, label (e.g. "SUN 12/13", US Eastern date), head, preview, when ("Sun, Dec 13 · 1:00 PM ET · CBS") and kick (kickoff in UTC, e.g. "2026-12-13T18:00:00Z"). preview = a 4–6 sentence preview: both teams' records and form, any earlier meeting this season, injuries, key matchups and the line if available. Rewrite the preview on every update. Never start head with "Preview": the page already shows it.
     • Later games: future:true, label (e.g. "SAT 12/19", or "TBD" if the date is not set), when (e.g. "Sat, Dec 19 · 8:20 PM ET · CBS") and kick (UTC) once the time is known. The page shows each viewer's own local time from kick, so never write other time zones in when. Update dates, times and networks if they change.
     • When a game becomes the next one, remove future and add upcoming, head and preview. When it has been played, remove upcoming, label, when, kick and preview and add the score, head and recap.
     • Playoffs: once a Bills playoff game (opponent or date) is known, add it at the end: wk 19, 20, 21 or 22 in order and rd = "WC", "DIV", "AFC" or "SB", otherwise with the same fields as regular-season games.
   - next: the next game (week, opp, title, when, kick, short). After the regular season, use the playoff game or leave next out.
   - players (starters): keep the x/y positions. If a starter changes, put the new player in the same spot and fill in every field: career, joined, short, pos, role, age, ht in feet and inches (e.g. "6'2"), wt in pounds, exp (seasons including this one, 0 = rookie), col, st (the 3–4 most important season stats for the position as [value, label], e.g. ["3,081", "Passing yards"]), note (a "Did you know?" fact; the page adds that prefix) and bk. Update everyone's st, note and inj. Remove inj when a player is healthy.
   - bench: the key backups of each unit (off, def, st) as objects. Fields: n (number), name, short, pos, role, desc (short line shown on the tile, e.g. "RB · 27 rec, 281 yds"), age, ht, wt, exp, col, career, joined, st (3–4 stats), note and inj if needed, with the same rules as players but without x, y and bk. If a starter drops to the bench, move his data there; if a backup becomes a starter, move him to players and give him his predecessor's x/y spot. Update every backup's st, desc, note and inj.
   - Also update leaders, kpis, trivia and sources.
   - Numbers in US style: thousands with a comma ("2,527"), decimal point ("65.4%"). Records and scores with an en dash ("11–2").
   - If a number cannot be confirmed, keep the previous value.

4. Check: python3 scripts/check_data.py data/teams/BUF.json. Fix every VIRHE line before committing.

5. Commit and push:
   - git add data/teams/BUF.json
   - git commit -m "Bills data: <meta.status> (<date>)"
   - git pull --rebase && git push origin main
   - If the push is rejected because main has moved (the ESPN build commits data every three hours), repeat git pull --rebase and push.
   - If pushing to main is refused for lack of permission, push the same commit to a branch of its own and name the branch in the summary.

6. Finally, write a short summary in Finnish of what changed. Do not use the word "mun".
```

## Vanhan artifact-tehtävän ohje (trig_01QfcVuca1KrkmR1QuKyRu49)

```text
Päivitä Peterin "Bills Gameday Sheet" -sivu (Claude-artifact https://claude.ai/code/artifact/3224ce21-a17e-44d0-afc3-39da48c04a8e) Buffalo Billsin ajantasaisilla tiedoilla. Peter käynnisti tämän painamalla sivun BUF-merkkiä. Tee työ alusta loppuun kysymättä mitään.

Sivun kaikki sisältö tulee tiedostosta bills-data.json. Päivitä vain se. Älä muuta sivun HTML:ää.

1. Hae nykyinen versio Artifact-työkalulla:
   - action "read", url yllä (ilman path-kenttää), jotta sivu lasketaan luetuksi ennen julkaisua.
   - action "read", url yllä, path "bills-data.json". Nykyinen data tallentuu paikalliseksi tiedostoksi. Kopioi se työhakemistoon ja muokkaa kopiota.
   - action "read", url yllä, path "index.html". Sivun HTML tallentuu paikalliseksi tiedostoksi. Käytä sitä julkaisussa sellaisenaan, muuttamatta.
   - Selvitä kellonaika komennolla: TZ=Europe/Helsinki date -Iseconds

2. Selvitä verkosta (WebSearch, WebFetch) Billsin tilanne juuri nyt. Lähteinä ESPN, CBS Sports, AP (esim. paikallislehtien AP-otteluraportit), Pro Football Network, buffalobills.com (myös buffalobills.com/team/stats ja buffalobills.com/schedule/2026/), NFL.com (myös nfl.com/schedules/2026/by-team/buffalo-bills), Wikipedia ja Bills On SI. Tarkista luvut kahdesta lähteestä aina kun mahdollista:
   - pelatut ottelut ja tulokset, voitto–tappio-tilanne, tehdyt ja päästetyt pisteet ottelua kohden
   - jokaisen uuden pelatun ottelun kulku: ratkaisevat pelit, tärkeimmät tilastot molemmilta joukkueilta, pallonmenetykset, loukkaantumiset
   - seuraava ottelu: vastustaja ja sen tilanne ja vire, loukkaantumiset, avainasetelmat, kerroin (spread ja yli/alle), aika ET ja Suomen aikaa, TV-kanava
   - loppukauden otteluohjelma: päivät, aloitusajat ja TV-kanavat (myös flex-siirrot ja viikon 18 aikataulu, kun se julkaistaan) sekä pudotuspeliottelut, kun ne ovat tiedossa
   - aloituskokoonpano, varapelaajat ja syvyyskaavio (hyökkäys 11, puolustus 11, erikoisjoukkueet LS, P, K, KR/PR), loukkaantumisstatukset
   - pelaajien kauden tilastot, tilastojohtajat (vastaanotto- ja juoksujaardit), joukkueen tunnusluvut ja kiinnostavat knoppitiedot
   Jos ottelu on parhaillaan käynnissä, älä merkitse keskeneräistä tulosta pelatuksi. Kirjoita meta.status-kenttään "Ottelu käynnissä" ja päivitä vain varmat tiedot.

3. Päivitä JSON täsmälleen samalla rakenteella ja samoilla kentillä kuin nykyisessä tiedostossa:
   - meta.updated = nykyhetki ISO 8601 -muodossa Suomen ajassa (esim. 2026-11-27T09:15:00+02:00).
   - meta.status = lyhyt tilanne, esim. "Viikon 12 jälkeen" tai "Ennen viikon 13 ottelua".
   - meta.changes = 2–6 lyhyttä suomenkielistä riviä siitä, mitä tässä päivityksessä muuttui: tulokset, loukkaantumiset, kokoonpanomuutokset, isot tilastomuutokset ja otteluohjelman muutokset. Jos mikään ei muuttunut, kirjoita ["Ei muutoksia edelliseen päivitykseen"].
   - team: record, ppg ja papg (desimaalipilkku).
   - games: koko kauden ohjelma aikajärjestyksessä. Vierasottelun opp alkaa @-merkillä, vapaaviikko on bye:true.
     • Pelattu ottelu: pf, pa, tarvittaessa ot:true sekä head ja recap. head = lyhyt otsikko (enintään noin 45 merkkiä, esim. "Bassin 57 jaardin potku viimeisellä sekunnilla"). recap = 4–6 virkkeen suomenkielinen otteluraportti: ottelun kulku, ratkaisevat pelit ja hetket, tärkeimmät tilastot molemmilta joukkueilta sekä merkittävät loukkaantumiset. Säilytä aiempien otteluiden head ja recap sellaisinaan; kirjoita ne vain uusille otteluille ja korjaa vanhaa vain, jos siinä on virhe.
     • Seuraava ottelu: upcoming:true, label (esim. "SU 13.12."), head ja preview. preview = 4–6 virkkeen suomenkielinen ennakko: molempien joukkueiden tilanne ja vire, keskinäinen aiempi kohtaaminen tällä kaudella, loukkaantumiset, avainasetelmat ja kerroin, jos se on saatavilla. Kirjoita preview joka päivityksellä uudelleen ajantasaiseksi. Älä aloita head-otsikkoa sanalla "Ennakko", koska sivu näyttää sen jo.
     • Sitä myöhemmät ottelut: future:true, label (esim. "LA 19.12.", tai "AVOIN", jos päivä ei ole tiedossa) ja when (esim. "La 19.12. · 20.20 ET = su 03.20 Suomen aikaa · CBS"). Päivitä päivät, ajat ja kanavat, jos ne muuttuvat.
     • Kun ottelu nousee seuraavaksi, poista siltä future ja when ja lisää upcoming, head ja preview. Kun ottelu on pelattu, poista siltä upcoming, label ja preview ja lisää tulos, head ja recap.
     • Pudotuspelit: kun Billsin pudotuspeliottelu (vastustaja tai päivä) on tiedossa, lisää se loppuun: wk 19, 20, 21 tai 22 järjestyksessä ja rd = "WC", "DIV", "AFC" tai "SB", muuten samoilla kentillä kuin runkosarjan ottelut.
   - next: seuraava ottelu (week, opp, title, when, short). Jos runkosarja on päättynyt, käytä pudotuspeliottelua tai jätä next pois.
   - players (aloittajat): pidä x/y-sijainnit ennallaan. Jos aloittaja vaihtuu, laita uusi pelaaja samalle paikalle ja täytä kaikki kentät: career, joined, short, pos, role, age, ht jalkoina ja tuumina (esim. "6'2"), wt paunoina, exp (kaudet tämä kausi mukaan lukien, 0 = tulokas), col, st (3–4 pelipaikan tärkeintä kauden tilastoa muodossa [arvo, selite]), note ja bk. Päivitä kaikkien st, note ja inj. Poista inj, kun pelaaja on terve.
   - bench: kunkin yksikön (off, def, st) tärkeimmät varapelaajat objekteina. Kentät: n (numero), name, short, pos, role, desc (lyhyt rivi, joka näkyy laatassa, esim. "RB · 27 koppia, 281 jaardia"), age, ht, wt, exp, col, career, joined, st (3–4 tilastoa), note ja tarvittaessa inj, samoilla säännöillä kuin players mutta ilman x-, y- ja bk-kenttiä. Jos aloittaja putoaa penkille, siirrä hänen tietonsa sinne; jos varapelaaja nousee aloittajaksi, siirrä hänet players-listaan ja anna hänelle edeltäjänsä x/y-paikka. Päivitä kaikkien varapelaajien st, desc, note ja inj.
   - Päivitä myös leaders, kpis, trivia ja sources.
   - Kaikki tekstit suomeksi, numerot suomalaisittain (desimaalipilkku, tuhaterottimena välilyönti, esim. "2 527").
   - Jos jotain lukua ei voi varmistaa, jätä edellinen arvo.
   - Tarkista, että JSON on kelvollinen: python3 -m json.tool tiedosto.json

4. Julkaise Artifact-työkalulla: action "publish", url yllä, file_path = vaiheessa 1 tallennettu index.html, files = {"bills-data.json": "<päivitetyn tiedoston polku>"}. Älä anna capabilities-, icon- tai contract-kenttää: jos capabilities jätetään pois, sivun BUF-päivityspainike säilyy toimivana. Jos julkaisu hylätään versioristiriidan takia, lue sivu uudelleen ja julkaise kerran uudestaan.

5. Kirjoita lopuksi suomeksi lyhyt yhteenveto siitä, mitä muuttui.

Älä käytä tekstissä sanaa "mun".
```
