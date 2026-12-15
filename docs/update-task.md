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

```text
Päivitä Peterin NFL Gameday Sheets -sivuston Buffalo Bills -data (tiedosto data/teams/BUF.json repossa PeteDePistole/gamedaysheets) ajantasaisilla tiedoilla ja pushaa se main-haaraan. Tee työ alusta loppuun kysymättä mitään.

Muokkaa vain tiedostoa data/teams/BUF.json. Älä muuta muita tiedostoja: muiden joukkueiden data tulee automaattisesti ESPN:stä.

1. Valmistelu:
   - git checkout main && git pull --rebase
   - Lue data/teams/BUF.json ja docs/data-schema.md.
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
   - meta.curated pysyy arvossa true (muuten automaattinen ESPN-haku kirjoittaa tiedoston yli).
   - meta.updated = nykyhetki ISO 8601 -muodossa Suomen ajassa (esim. 2026-11-27T09:15:00+02:00).
   - meta.status = lyhyt tilanne, esim. "Viikon 12 jälkeen" tai "Ennen viikon 13 ottelua".
   - meta.changes = 2–6 lyhyttä suomenkielistä riviä siitä, mitä tässä päivityksessä muuttui: tulokset, loukkaantumiset, kokoonpanomuutokset, isot tilastomuutokset ja otteluohjelman muutokset. Jos mikään ei muuttunut, kirjoita ["Ei muutoksia edelliseen päivitykseen"].
   - team: record, ppg ja papg (desimaalipilkku). Säilytä color ja color2, jos ne ovat tiedostossa.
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

4. Tarkista: python3 scripts/check_data.py data/teams/BUF.json. Korjaa kaikki VIRHE-rivit ennen commitia.

5. Commitoi ja pushaa:
   - git add data/teams/BUF.json
   - git commit -m "Billsin data: <meta.status> (<päivämäärä>)"
   - git pull --rebase && git push origin main
   - Jos push hylätään, koska main on muuttunut (ESPN-haku commitoi dataa kolmen tunnin välein), toista git pull --rebase ja push.

6. Kirjoita lopuksi suomeksi lyhyt yhteenveto siitä, mitä muuttui.

Älä käytä tekstissä sanaa "mun".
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
