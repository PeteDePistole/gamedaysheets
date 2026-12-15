---
description: Tarkista ja julkaise sivu GitHub Pagesiin
---
Julkaise NFL Gameday Sheets GitHubiin (GitHub Pages julkaisee main-haaran automaattisesti).

1. `git pull --rebase`, koska datan päivitystyönkulku commitoi dataa kolmen tunnin välein.
2. Aja `npm test`, jos Node ja Python ovat käytettävissä. Muuten testit ajetaan GitHub Actionsissa
   pushin jälkeen (työnkulku Testit).
3. Commitoi muutokset ja `git push`.
4. Kerro Peterille yhdellä lauseella, mitä sivulla muuttui.
