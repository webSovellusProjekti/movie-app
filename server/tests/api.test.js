import { describe, it, expect, vi, afterEach } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';

// Testaa /api/health reitti
describe('health', () => {
  it('GET /api/health palauttaa ok', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
});

// Testaa /api/movies/search reitti
describe('elokuvahaku', () => {
  it('ilman hakusanaa palauttaa 400', async () => {
    const res = await request(app).get('/api/movies/search');

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Hakusana puuttuu.');
  });

  it('tyhjällä hakusanalla palauttaa 400', async () => {
    const res = await request(app).get('/api/movies/search').query({ q: '   ' });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Hakusana puuttuu.');
  });
});

// Testaa autentikointireitit
describe('autentikointi', () => {
  it('kirjautuminen tyhjillä kentillä palauttaa 400', async () => {
    const res = await request(app).post('/api/auth/login').send({});

    expect(res.status).toBe(400);
  });

  it('rekisteröinti puuttuvilla kentillä palauttaa 400', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ username: 'testi' });

    expect(res.status).toBe(400);
  });

  it('rekisteröinti heikolla salasanalla palauttaa 400', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ username: 'testi', email: 'testi@example.com', password: 'heikko' });

    expect(res.status).toBe(400);
  });

  it('/api/auth/me ilman kirjautumista palauttaa 401', async () => {
    const res = await request(app).get('/api/auth/me');

    expect(res.status).toBe(401);
  });
});

describe('elokuvan tiedot', () => {
  it('kirjaimia sisältävä tunniste palauttaa 400', async () => {
    const res = await request(app).get('/api/movies/abc');

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Virheellinen elokuvan tunniste.');
  });

  it('numeron ja kirjaimen sekoitus palauttaa 400', async () => {
    const res = await request(app).get('/api/movies/12abc');

    expect(res.status).toBe(400);
  });

  it('/search ei jää /:id-reitin alle', async () => {
    const res = await request(app).get('/api/movies/search');

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Hakusana puuttuu.');
  });
});

describe('elokuvahaku, hakuehdot', () => {
  it('kaksi hakuehtoa yhtä aikaa palauttaa 400', async () => {
    const res = await request(app)
      .get('/api/movies/search')
      .query({ q: 'matrix', actor: 'keanu' });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Käytä vain yhtä hakuehtoa kerrallaan.');
  });

  it('liian pitkä näyttelijän nimi palauttaa 400', async () => {
    const res = await request(app)
      .get('/api/movies/search')
      .query({ actor: 'a'.repeat(101) });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Hakusana on liian pitkä.');
  });
});

// Testaa virheenkäsittelyä
describe('virheenkäsittely', () => {
  it('tuntematon /api-osoite palauttaa JSON-virheen ja 404', async () => {
    const res = await request(app).get('/api/ei-ole-olemassa');

    expect(res.status).toBe(404);
    expect(res.headers['content-type']).toMatch(/json/);
    expect(res.body.error).toBe('Reittiä ei löytynyt.');
  });

  it('virheellinen JSON palauttaa 400', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"username":');

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Virheellinen JSON.');
  });

  it('olemassa oleva reitti toimii edelleen', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
});

describe('security headers', () => {
  it('vastauksessa on Content-Security-Policy ja nosniff', async () => {
    const res = await request(app).get('/api/health');

    expect(res.headers['content-security-policy']).toContain('cdn.jsdelivr.net');
    expect(res.headers['content-security-policy']).toContain('image.tmdb.org');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });
});

describe('arvostelun julkaisu', () => {
  it('ilman kirjautumista palauttaa 401', async () => {
    const res = await request(app)
      .post('/api/reviews/603')
      .send({ rating: 5, body: 'Hyvä' });

    expect(res.status).toBe(401);
    expect(res.body.error).toBe('Kirjautuminen vaaditaan.');
  });
});

describe('arvostelun tarkistukset', () => {
  // Kirjautumaton saa 401 ennen sisällön tarkistusta
  it('virheellinen elokuvan tunniste ilman kirjautumista palauttaa 401', async () => {
    const res = await request(app).post('/api/reviews/abc').send({ review: 'Hyvä' });

    expect(res.status).toBe(401);
  });
});

describe('TMDB-virhe', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('TMDB:n virhe palauttaa 502 ja yleisen viestin', async () => {
    process.env.VITE_TMDB_API_KEY = 'testi';
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({ ok: false, status: 500 });

    const res = await request(app).get('/api/movies/popular');

    expect(res.status).toBe(502);
    expect(res.body.error).toBe('Ulkoisen palvelun kutsu epäonnistui.');
  });
});

describe('elokuvahaku, vuosi ja laji', () => {
  it('virheellinen vuosi palauttaa 400', async () => {
    const res = await request(app)
      .get('/api/movies/search')
      .query({ q: 'matrix', year: 'abcd' });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Virheellinen vuosi.');
  });

  it('liian vanha vuosio palauttaa 400', async () => {
    const res = await request(app)
      .get('/api/movies/search')
      .query({ q: 'matrix', year: '1700' });

    expect(res.status).toBe(400);
  });

  it('ei-numerinen lajin tunniste palauttaa 400', async () => {
    const res = await request(app)
      .get('/api/movies/search')
      .query({ genre: 'abc' });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Virheellinen lajin tunniste.');
  });

  it('laji ja nimi yhtä aikaa palauttaa 400', async () => {
    const res = await request(app)
      .get('/api/movies/search')
      .query({ genre: '28', q: 'matrix' });

    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Käytä vain yhtä hakuehtoa kerrallaan.');
  });

  it('/genres ei jää /:id-reitin alle', async () => {
    const res = await request(app).get('/api/movies/genres');

    expect(res.status).not.toBe(400);
  });
});

describe('arvostelun muokkaus ja poisto', () => {
  it('muokkaus ilman kirjautumista palauttaa 401', async () => {
    const res = await request(app).put('/api/reviews/603').send({ review: 'Hyvä' });

    expect(res.status).toBe(401);
  });

  it('poisto ilman kirjautumista palauttaa 401', async () => {
    const res = await request(app).delete('/api/reviews/1');

    expect(res.status).toBe(401);
  });
});
