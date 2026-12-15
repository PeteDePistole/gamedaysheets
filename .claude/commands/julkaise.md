---
description: Tarkista ja julkaise sivu artifactiin
---
Julkaise Bills Gameday Sheet artifactiin CLAUDE.md:n "Julkaisu artifactiin" -ohjeen mukaan.

1. Aja `npm test`. Jos jokin tarkistus epäonnistuu, korjaa se ennen julkaisua.
2. Artifact `read` ilman `path`-kenttää. Jos julkaistu `bills-data.json` on uudempi kuin repossa
   (`meta.updated`), aja ensin `/synkronoi`.
3. Artifact `publish`: url https://claude.ai/code/artifact/3224ce21-a17e-44d0-afc3-39da48c04a8e,
   `file_path` index.html ja tarvittaessa `files` {"bills-data.json": "bills-data.json"}.
   Ei `capabilities`-, `icon`- eikä `contract`-kenttää.
4. Commitoi ja kerro Peterille yhdellä lauseella, mitä sivulla muuttui.
