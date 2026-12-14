# Testausdokumentaatio

Tila: luonnos. Päivitetään testien lisääntyessä.

## Testausstrategia

- Manuaaliset API-testit (curl): ajetaan paikallisesti Dockerilla ja Azuressa.
- Tuotantobuildin testi: `npm run build` ja `node server/src/index.js`, eli samalla tavalla kuin Azure käynnistää sovelluksen.
- E2E-testit: Playwright (`e2e/`), ajetaan paikallisesti, Azurea vastaan ja GitHub Actionsissa (`.github/workflows/e2e.yml`) jokaisessa pull requestissa ja pushissa mainiin.
- API-testit automaattisesti: Vitest ja Supertest (`server/tests`), ajetaan paikallisesti Dockerissa ja GitHub Actionsissa (`.github/workflows/tests.yml`) jokaisessa pull requestissa ja pushissa mainiin.

## Testien ajaminen

Paikallinen ympäristö:

```
docker compose up -d --build
docker compose ps
```

Tuotantobuild ilman Dockeria:

```
npm --prefix client ci
npm --prefix server ci
npm run build
PORT=3002 DB_HOST=localhost SESSION_SECRET=local-test node server/src/index.js
```

API-testit (Vitest ja Supertest):

```
docker compose up -d
docker compose exec backend npm test
```

E2E-testit (Playwright), paikallista Docker-ympäristöä vastaan:

```
docker compose up -d
cd e2e && npm test
```

E2E-testit Azurea vastaan:

```
cd e2e && E2E_BASE_URL=https://movie-app-2026-d2dcfqeycwafhca3.swedencentral-01.azurewebsites.net npm test
```

GitHub Actions ajaa molemmat testityypit automaattisesti Postgres-palvelukontilla ja `server/db/schema.sql`-skeemalla. Epäonnistunut E2E-ajo tallentaa Playwrightin tulokset artefaktiksi (`playwright-results`). Palvelinta vastaan tehtävät E2E-testit käyttävät GitHub-salaisuutta `VITE_TMDB_API_KEY`.

## Testitapaukset

Tila-sarake: läpäisty = ajettu ja toimi, ei testattu = ei vielä ajettu.

| ID | Kuvaus | Tyyppi | Ympäristö | Tila |
|----|--------|--------|-----------|------|
| T1 | GET /api/health palauttaa {"status":"ok"} | manuaalinen | paikallinen, Azure | läpäisty |
| T2 | GET /api/health/db palauttaa {"status":"ok","database":"connected"} | manuaalinen | paikallinen, Azure | läpäisty |
| T3 | POST /api/auth/login tuntemattomalla käyttäjällä palauttaa virheilmoituksen | manuaalinen | paikallinen, Azure | läpäisty |
| T4 | GET /api/movies/popular palauttaa elokuvat (TMDB palvelimen kautta) | manuaalinen | paikallinen | läpäisty |
| T5 | Tuotantobuild: Express tarjoilee Reactin (HTTP 200 osoitteessa /) | manuaalinen | paikallinen | läpäisty |
| T6 | Skeema latautuu tyhjään tietokantaan (8 taulua) | manuaalinen | paikallinen, Azure | läpäisty |
| T7 | Rekisteröinti onnistuu selaimessa ja käyttäjä tallentuu tietokantaan | Playwright | Paikallinen, CI | läpäisty |
| T8 | Kirjautuminen onnistuu selaimessa ja /api/auth/me palauttaa käyttäjän | Playwright | paikallinen, CI | läpäisty |
| T9 | Kirjautuminen säilyy Azuressa (secure-eväste, trust proxy): kirjautuminen palautti 200 ja Set-Cookie-otsakkeen (HttpOnly, Secure, SameSite=Lax) | manuaalinen | Azure | läpäisty |
| T10 | Etusivu näyttää elokuvakortit eikä selaimessa tule virheitä | Playwright | paikallinen, Azure | läpäisty |
| T11 | E2E: rekisteröinti, kirjautuminen ja uloskirjautuminen (/api/auth/me palauttaa 401 kirjautumisen jälkeen) | Playwright | paikallinen, CI | läpäisty |
| T12 | Elokuvahaku ilman hakusanaa palauttaa 400, elokuvan virheellinen tunniste palauttaa 400, /search ei jää /:id-reitin alle | automaattinen (Supertest) | paikallinen | läpäisty |
| T13 | Rekisteröinti puuttuvilla kentillä ja heikolla salasanalla sekä kirjautuminen tyhjillä kentillä palauttavat 400, /api/auth/me ilman kirjautumista palauttaa 401 | automaattinen (Supertest) | paikallinen | läpäisty |
| T14 | POST /api/groups ilman kirjautumista palauttaa 401 | automaattinen (Supertest) | paikallinen | läpäisty |
| T15 | POST /api/groups kirjautuneena palauttaa 201 ja tyhjällä nimellä 400 | manuaalinen | paikallinen | läpäisty |
| T16 | Ryhmän luoja tulee ryhmän admin-jäseneksi (group_members) | manuaalinen | paikallinen | läpäisty |
| T17 | Ryhmien kulku kahdella käyttäjällä: listaus, yksityisen ryhmän näkyvyys (ulkopuolinen saa 404), jäsenlista ja sähköpostit eivät näy ulkopuoliselle, liittyminen julkiseen ryhmään ja 409 toisella kerralla, yksityiseen ryhmään ei voi liittyä | automaattinen (Supertest, groupflows.test.js) | paikallinen, CI | läpäisty |
| T18 | Ryhmän listaus, sivu, liittyminen ja poistuminen ilman kirjautumista palauttavat 401 | automaattinen (Supertest) | paikallinen, CI | läpäisty |
| T19 | Hakuehtojen tarkistus: kaksi pääehtoa yhtä aikaa 400, liian pitkä hakusana 400, virheellinen vuosi 400, ei-numeerinen lajin tunniste 400 | automaattinen (Supertest) | paikallinen, CI | läpäisty |
| T20 | Haku ohjaajalla (director=christopher nolan) palauttaa Nolanin elokuvia, tuntematon nimi palauttaa tyhjän listan | manuaalinen | paikallinen | läpäisty |
| T21 | Virheenkäsittely: tuntematon /api-osoite palauttaa JSON 404, virheellinen JSON palauttaa 400, TMDB:n virhe palauttaa 502 (fetch mockattu) | automaattinen (Supertest) | paikallinen, CI | läpäisty |
| T22 | Turvaotsakkeet: Content-Security-Policy sisältää cdn.jsdelivr.net ja image.tmdb.org, X-Content-Type-Options on nosniff | automaattinen (Supertest) | paikallinen, CI | läpäisty |
| T23 | Arvostelureitit (julkaisu, muokkaus, poisto) ilman kirjautumista palauttavat 401 | automaattinen (Supertest) | paikallinen, CI | läpäisty |
| T24 | Ylläpitäjä luo yksityiselle ryhmälle kutsulinkin, ja kutsulinkillä näkyy vain ryhmän nimi | automaattinen (Supertest) | paikallinen, CI | läpäisty |
| T25 | Liittymispyynnön voi lähettää kutsulinkillä, toinen pyyntö palauttaa 409 ja pyynnön jättänyt ei näe yksityistä ryhmää | automaattinen (Supertest) | paikallinen, CI | läpäisty |
| T26 | Odottavat pyynnöt näkee vain ylläpitäjä (muille 404) eikä lista sisällä sähköposteja, ja ei-ylläpitäjä ei voi hyväksyä pyyntöä | automaattinen (Supertest) | paikallinen, CI | läpäisty |
| T27 | Hyväksyntä tekee käyttäjästä jäsenen, hylkäys ei, ja käsitelty pyyntö poistuu odottavien listalta (uusi käsittely palauttaa 404) | automaattinen (Supertest) | paikallinen, CI | läpäisty |
| T28 | Ryhmän jäsen voi julkaista ryhmän arvostelun (näkyvyys asetetaan palvelimella), sama käyttäjä voi julkaista myös julkisen arvostelun samasta elokuvasta ja toinen arvostelu samaan ryhmään palauttaa 409 | automaattinen (Supertest) | paikallinen, CI | läpäisty |
| T29 | Ryhmän arvostelun julkaisu ei-jäsenenä tai olemattomaan ryhmään palauttaa 404 ja virheellinen groupId palauttaa 400 | automaattinen (Supertest) | paikallinen, CI | läpäisty |
| T30 | Julkinen lista ei sisällä ryhmän arvosteluja, ja ?groupId= näyttää ne vain jäsenelle (ilman kirjautumista 401, ei-jäsenelle 404, virheelliselle tunnisteelle 400) | automaattinen (Supertest) | paikallinen, CI | läpäisty |
| T31 | Listan voi luoda kuvauksella (siistitään, puuttuva tai tyhjä tallentuu tyhjänä), 500 merkkiä sallitaan, 501 ja ei-teksti palauttavat 400, ja kuvaus näkyy käyttäjän listoissa, julkisella jaetulla listalla ja ryhmän listalla | automaattinen (Supertest) | paikallinen, CI | läpäisty |
| T32 | Kuvauksen muokkaus: omistaja muokkaa ja tyhjentää, puuttuva tai liian pitkä kuvaus palauttaa 400, toinen käyttäjä 404 (kuvaus ei muutu), ilman kirjautumista 401 ja ryhmän listaa muokkaa vain ryhmän jäsen | automaattinen (Supertest) | paikallinen, CI | läpäisty |
| T33 | Elokuvahaun sivutus (TMDB mockattu): oletussivu on 1 ja vastauksessa on totalPages, page välittyy TMDB:lle nimi- ja vuosihaussa, virheellinen sivunumero (0, 501, abc, 1.5, -1) palauttaa 400 ilman TMDB-kutsua, näyttelijähaku jakautuu 20 elokuvan sivuihin ilman päällekkäisyyksiä, näyttelijän elokuvat ovat uusimmasta vanhimpaan, nimihaku vuodella palauttaa samat kentät ja suodattaa vuoden mukaan, ja näyttelijä- ja ohjaajahaku hakevat henkilöhaun kaikki sivut oikeasta osoitteesta | automaattinen (Supertest) | paikallinen, CI | läpäisty |
