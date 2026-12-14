# Tekninen määrittely

Tila: luonnos. Päivitetään projektin edetessä.

## Teknologiat

- Frontend: React (Vite), react-router-dom
- Backend: Express (Node.js 24)
- Tietokanta: PostgreSQL 18
- Istunnot: express-session, tallennus tietokantaan (connect-pg-simple)'
- salasanat: bcrypt
- Elokuvatiedot: TMDB API (haku palvelimen kautta)
- Versionhallinta: GitHub
- Julkaisu: Azure App Service (Linux), Azure Database for PostgreSQL flexible server
- Paikallinen kehitys: Docker Compose

## Arkkitehtuuri

```mermaid
flowchart LR
    Selain[Selain: React] -->|/api| Express[Express-palvelin]
    Express --> DB[(PostgreSQL)]
    Express -->|API-avain palvelimella| TMDB[TMDB API]
```

Tuotannossa Express tarjoilee sekä API:n että käännetyn Reactin (`client/dist`) samasta osoitteesta. Paikallisessa kehityksessä Vite-kehityspalvelin välittää `/api`-pyynnöt backendille.

## Hakemistorakenne

| Polku | Sisältö |
|-------|---------|
| `client/` | React-sovellus |
| `server/src/` | Express: `app.js`, `index.js`, `db.js` |
| `server/src/routes/` | API-reitit |
| `server/src/controllers/` | HTTP-pyyntöjen käsittely |
| `server/src/services/` | Tietokanta- ja ulkoisten rajapintojen kutsut |
| `server/src/middleware/` | Väliohjelmistot (esim. `requireAuth`) |
| `server/db/schema.sql` | Tietokannan skeema |
| `docs/` | Dokumentaatio |

## Tietokanta

Skeema: `server/db/schema.sql`. Kaavio: `docs/erd.md` ja `docs/schema.dbml`.

Istuntotaulu `user_sessions` on mukana `schema.sql`-tiedostossa. Lisäksi `connect-ph-simple` luo sen tarvittaessa itse (`createTableIfMissing`).

## API

| Metodi | Polku | Kuvaus | Kirjautuminen |
|--------|-------|--------|---------------|
| GET | /api/health | Palvelimen tilan tarkistus | ei |
| GET | /api/health/db | Tietokantayhteyden tarkistus | ei |
| POST | /api/auth/register | Rekisteröinti | ei |
| POST | /api/auth/login | Kirjautuminen | ei |
| GET | /api/auth/me | Kirjautuneen käyttäjän tiedot | kyllä |
| POST | /api/auth/logout | Uloskirjautuminen | kyllä |
| DELETE | /api/auth/account | Käyttäjätilin poisto | kyllä |
| GET | /api/movies/popular | Suositut elokuvat (TMDB) | ei |
| GET | /api/movies/search | Elokuvahaku (TMDB). Yksi pääehto: q (nimi), actor, director tai genre (lajin tunniste). Valinnaiset year (q ja genre) ja page (1-500, oletus 1). Vastaus: { movies, page, totalPages }. Nimi-, laji- ja vuosihaun sivutus tulee TMDB:ltä (20 elokuvaa/sivu), näyttelijä- ja ohjaajahaun tulokset palvelin jakaa itse 20 elokuvan sivuihin | ei |
| GET | /api/movies/genres | Elokuvalajit (TMDB) | ei |
| GET | /api/movies/:id | Elokuvan tiedot ja näyttelijät (TMDB) | ei |
| POST | /api/reviews/:id | Arvostelun julkaisu elokuvalle. Rungon valinnainen groupId tekee siitä ryhmän arvostelun (vain jäsen, muuten 404) | kyllä |
| GET | /api/reviews/:id | Elokuvan julkiset arvostelut, vastaus { reviews: [...] } | ei |
| GET | /api/reviews/:id?groupId=N | Elokuvan arvostelut ryhmälle N (vain jäsen, muuten 404), vastaus { reviews: [...] } | kyllä |
| PUT | /api/reviews/:id | Oman arvostelun muokkaus | kyllä |
| DELETE | /api/reviews/:reviewId | Oman arvostelun poisto | kyllä |
| POST | /api/groups | Ryhmän luonti, luoja tulee ylläpitäjäksi | kyllä |
| GET | /api/groups | Ryhmien listaus: julkiset ryhmät ja ne yksityiset, joiden jäsen käyttäjä on | kyllä |
| GET | /api/groups/:id | Ryhmän tiedot, jäsenlista vain jäsenille, yksityinen ryhmä ulkopuoliselle 404 | kyllä |
| POST | /api/groups/:id/join | Liittyminen julkiseen ryhmään | kyllä |
| DELETE | /api/groups/:id/leave | Ryhmästä poistuminen | kyllä |
| POST | /api/groups/:id/invite | Kutsulinkin tokenin luonti tai nollaus, vain yksityisen ryhmän ylläpitäjä | kyllä |
| GET | /api/groups/invite/:token | Ryhmän nimi kutsulinkin tokenilla, vain yksityiset ryhmät | kyllä |
| POST | /api/groups/invite/:token/request | Liittymispyyntö yksityiseen ryhmään kutsulinkillä | kyllä |
| GET | /api/groups/:id/requests | Ryhmän odottavat liittymispyynnöt, vain ylläpitäjä, muille 404 | kyllä |
| POST | /api/groups/:id/requests/:userId/approve | Liittymispyynnön hyväksyntä, käyttäjä lisätään jäseneksi, vain ylläpitäjä | kyllä |
| POST | /api/groups/:id/requests/:userId/reject | Liittymispyynnön hylkäys, vain ylläpitäjä | kyllä |
| POST | /api/lists | Listan luonti, valinnainen description (enintään 500 merkkiä, muuten 400) | kyllä |
| GET | /api/lists | Kirjautuneen käyttäjän listat, kuvaus mukana | kyllä |
| PATCH | /api/lists/:id | Listan kuvauksen muokkaus (description, tyhjä teksti tai null tyhjentää). Listan omistaja tai ryhmän listalla ryhmän jäsen, muille 404 | kyllä |
| POST | /api/groups/:id/lists | Ryhmän listan luonti, valinnainen description, vain ryhmän jäsen | kyllä |
| GET | /api/lists/jaettu/:id | Julkinen lista ja sen elokuvat, kuvaus mukana | ei |

## Tietoturva

- Salasanat tallennetaan bcrypt-hashina.
- SQL-kyselyt ovat parametrisoituja
- Istuntoeväste: `httpOnly`, `sameSite: lax`, `secure` tuotannossa. App Servicen proxyn takia `trust proxy` on käytössä.
- Salaisuudet (tietokanta, `SESSION_SECRET`, TMDB-avain) ovat ympäristömuuttujissa. `.env` ei mene GitHubiin. TMDB-kutsut tehdään palvelimelta, joten avain ei päädy selaimeen itsessään.
- Ei vielä toteutettu: kirjautumisen ja rekisteröinnin rate limiting (S2), CSP (S3), kaksivaiheinen tunnistautuminen (S4).
- Security headers ja Content-Security-Policy (helmet): sallitaan vain oma osoite, Bootstrap (cdn.jsdelivr.net) ja TMDB:n julisteet (image.tmdb.org). Tyyleille sallitaan unsafe-inline.
- Keskitetty virheenkäsittely (app.js): tuntematon /api-osoite palauttaa JSON 404, virheellinen JSON 400, TMDB-virheet 502 ja muut käsittelemättömät virheet 500 ilman sisäisiä tietoja.

## Käyttöönotto

- Testit ajetaan erillisillä workfloweilla `.github/workflows/tests.yml` (API-testit) ja `.github/workflows/e2e.yml` (Playwright). Ne eivät vaikuta Azureen. Mainin suojasäännöt vaativat, että molemmat tarkistukset menevät läpi ennen mergeä.
- Push `main`-haaraan käynnistää GitHub Actions -workflowin `.github/workflows/main_movie-app-2026.yml`.
- Workflow asentaa riippuvuudet, ajaa `npm run build` ja vie paketin App Serviceen. Kesto noin 4 minuuttia.
- Azuren App settings: `NODE_ENV`, `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_SSL`, `SESSION_SECRET`, `VITE_TMDB_API_KEY`.
- Skeema ajetaan Azuren tietokantaan erikseen (DBeaver tai `psql`).
- Ohjeet: README.md.
