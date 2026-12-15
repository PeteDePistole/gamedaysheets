---
description: Hae julkaistu sivu ja data artifactista repoon
---
Hae Bills Gameday Sheetin julkaistut tiedostot artifactista ja tuo ne repoon.

1. Artifact `read`, url https://claude.ai/code/artifact/3224ce21-a17e-44d0-afc3-39da48c04a8e,
   `paths` ["index.html", "bills-data.json"]. Tiedostot tallentuvat paikallisesti.
2. Kopioi ne repon juureen ja näytä `git diff --stat`.
3. Jos vain `bills-data.json` muuttui, commitoi viestillä "Synkronoi data artifactista
   (päivitetty <meta.updated>)". Jos `index.html` muuttui, kerro Peterille mitä muuttui ennen commitia,
   koska BUF-tehtävän ei pitäisi muuttaa sivua.

Jos Artifact-työkalua ei ole, kerro, että synkronointi onnistuu claude.ai-istunnossa.
