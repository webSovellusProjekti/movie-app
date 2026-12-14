import { describe, it, expect, beforeAll, afterEach, vi } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';

// TMDB-kutsut korvataan, joten testit eivät käytä oikeaa rajapintaa
function mockTmdb(handler) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => ({
    ok: true,
    status: 200,
    json: async () => handler(new URL(String(url)))
  }));
}

function calledUrls(spy) {
  return spy.mock.calls.map(([url]) => new URL(String(url)));
}

// Näyttelijähaun mock: yksi henkilö, jolla on annettu määrä elokuvia
function mockActor(count) {
  const cast = Array.from({ length: count }, (_, i) => ({
    id: i + 1,
    title: `Elokuva ${i + 1}`,
    release_date: '2020-01-01'
  }));

  return mockTmdb((url) => {
    if (url.pathname === '/3/search/person') {
      return {
        results: [{ id: 7, name: 'Keanu Reeves', popularity: 10 }],
        total_pages: 1
      };
    }

    return { cast };
  });
}

describe('elokuvahaun sivutus', () => {
  beforeAll(() => {
    process.env.VITE_TMDB_API_KEY ||= 'testiavain';
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('oletussivu on 1 ja vastauksessa on totalPages', async () => {
    const spy = mockTmdb(() => ({
      results: [{ id: 1, title: 'A' }],
      total_pages: 7
    }));

    const res = await request(app).get('/api/movies/search?q=matrix').expect(200);

    expect(res.body.movies).toHaveLength(1);
    expect(res.body.page).toBe(1);
    expect(res.body.totalPages).toBe(7);
    expect(calledUrls(spy)[0].searchParams.get('page')).toBe('1');
  });

  it('page-parametri välittyy TMDB:lle nimihaussa', async () => {
    const spy = mockTmdb(() => ({ results: [], total_pages: 7 }));

    const res = await request(app)
      .get('/api/movies/search?q=matrix&page=2')
      .expect(200);

    expect(res.body.page).toBe(2);
    expect(calledUrls(spy)[0].searchParams.get('page')).toBe('2');
  });

  it('page-parametri välittyy TMDB:lle pelkällä vuosihaulla', async () => {
    const spy = mockTmdb(() => ({ results: [], total_pages: 9 }));

    const res = await request(app)
      .get('/api/movies/search?year=2020&page=3')
      .expect(200);

    const url = calledUrls(spy)[0];

    expect(url.pathname).toBe('/3/discover/movie');
    expect(url.searchParams.get('page')).toBe('3');
    expect(res.body.page).toBe(3);
    expect(res.body.totalPages).toBe(9);
  });

  it.each(['0', '501', 'abc', '1.5', '-1'])(
    'virheellinen sivunumero %s palauttaa 400',
    async (page) => {
      const spy = mockTmdb(() => ({ results: [] }));

      await request(app)
        .get(`/api/movies/search?q=matrix&page=${page}`)
        .expect(400);

      expect(spy).not.toHaveBeenCalled();
    }
  );

  it('näyttelijähaku jaetaan 20 elokuvan sivuihin', async () => {
    mockActor(45);

    const first = await request(app)
      .get('/api/movies/search?actor=keanu&page=1')
      .expect(200);

    expect(first.body.movies).toHaveLength(20);
    expect(first.body.totalPages).toBe(3);

    const last = await request(app)
      .get('/api/movies/search?actor=keanu&page=3')
      .expect(200);

    expect(last.body.movies).toHaveLength(5);

    const beyond = await request(app)
      .get('/api/movies/search?actor=keanu&page=4')
      .expect(200);

    expect(beyond.body.movies).toHaveLength(0);
    expect(beyond.body.totalPages).toBe(3);
  });

  it('näyttelijähaun sivuilla ei ole päällekkäisiä eikä puuttuvia elokuvia', async () => {
    mockActor(45);

    const ids = [];

    for (const page of [1, 2, 3]) {
      const res = await request(app)
        .get(`/api/movies/search?actor=keanu&page=${page}`)
        .expect(200);

      ids.push(...res.body.movies.map((movie) => movie.id));
    }

    expect(ids).toHaveLength(45);
    expect(new Set(ids).size).toBe(45);
  });

  it('näyttelijän elokuvat ovat uusimmasta vanhimpaan', async () => {
    mockTmdb((url) => {
      if (url.pathname === '/3/search/person') {
        return {
          results: [{ id: 7, name: 'Keanu Reeves', popularity: 10 }],
          total_pages: 1
        };
      }

      return {
        cast: [
          { id: 1, title: 'Vanha', release_date: '1999-03-31' },
          { id: 2, title: 'Uusi', release_date: '2021-12-22' },
          { id: 3, title: 'Keski', release_date: '2010-07-16' }
        ]
      };
    });

    const res = await request(app)
      .get('/api/movies/search?actor=keanu')
      .expect(200);

    expect(res.body.movies.map((movie) => movie.id)).toEqual([2, 3, 1]);
  });


  it.each(['actor', 'director'])(
    '%s-haku hakee henkilöhaun kaikki sivut oikeasta osoitteesta',
    async (type) => {
      const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url) => {
        const u = new URL(String(url));

        if (u.pathname === '/3/search/person') {
          const page = u.searchParams.get('page');

          return {
            ok: true,
            status: 200,
            json: async () => ({
              results: [{ id: Number(page), name: `Keanu ${page}`, popularity: 10 }],
              total_pages: 2
            })
          };
        }

        if (/^\/3\/person\/\d+\/movie_credits$/.test(u.pathname)) {
          return { ok: true, status: 200, json: async () => ({ cast: [], crew: [] }) };
        }

        // Tuntematon osoite: TMDB vastaa 404
        return { ok: false, status: 404, json: async () => ({}) };
      });

      await request(app).get(`/api/movies/search?${type}=keanu`).expect(200);

      const pages = calledUrls(spy)
        .filter((u) => u.pathname === '/3/search/person')
        .map((u) => u.searchParams.get('page'));

      expect(pages).toEqual(['1', '2']);
    }
  );

  it('nimihaku vuodella palauttaa samat kentät ja suodattaa vuoden mukaan', async () => {
    mockTmdb(() => ({
      results: [
        { id: 1, title: 'Matrix', release_date: '1999-03-31' },
        { id: 2, title: 'Matrix Reloaded', release_date: '2003-05-15' }
      ],
      total_pages: 4
    }));

    const res = await request(app)
      .get('/api/movies/search?q=matrix&year=1999&page=2')
      .expect(200);

    expect(Array.isArray(res.body.movies)).toBe(true);
    expect(res.body.movies.map((movie) => movie.id)).toEqual([1]);
    expect(res.body.page).toBe(2);
    expect(res.body.totalPages).toBe(4);
  });
});
