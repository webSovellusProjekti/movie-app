import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { pool } from '../src/db.js';

// Jokainen ajo käyttää omaa etuliitettä, joten ajot eivät törmää toisiinsa
const prefix = `rv${Date.now()}`;
const password = 'Testi123!';
const movieId = 603;

async function createUser(name) {
  const agent = request.agent(app);
  const username = `${prefix}_${name}`;

  await agent
    .post('/api/auth/register')
    .send({ username, email: `${username}@example.com`, password })
    .expect(201);

  await agent.post('/api/auth/login').send({ username, password }).expect(200);

  return agent;
}

describe('arvostelun luonti (POST /api/reviews/:id)', () => {
  let user;

  beforeAll(async () => {
    user = await createUser('a');
  });

  afterAll(async () => {
    // Arvostelut ensin, koska ne viittaavat käyttäjiin
    await pool.query(
      `DELETE FROM reviews WHERE user_id IN (SELECT id FROM users WHERE username LIKE $1)`,
      [`${prefix}%`]
    );
    await pool.query(`DELETE FROM users WHERE username LIKE $1`, [`${prefix}%`]);
  });

  it('virheellinen elokuvan tunniste palauttaa 400', async () => {
    const res = await user.post('/api/reviews/abc').send({ review: 'Hyvä', rating: 5 });

    expect(res.status).toBe(400);
  });

  it('virheellinen arvosana palauttaa 400', async () => {
    for (const rating of [0, 6, 3.5, '5', undefined]) {
      const res = await user.post(`/api/reviews/${movieId}`).send({ review: 'Hyvä', rating });

      expect(res.status).toBe(400);
    }
  });

  it('tyhjä arvostelu palauttaa 400', async () => {
    for (const review of ['', '   ', undefined]) {
      const res = await user.post(`/api/reviews/${movieId}`).send({ review, rating: 5 });

      expect(res.status).toBe(400);
    }
  });

  it('liian pitkä arvostelu palauttaa 400', async () => {
    const res = await user
      .post(`/api/reviews/${movieId}`)
      .send({ review: 'a'.repeat(5001), rating: 5 });

    expect(res.status).toBe(400);
  });

  it('HTML-tagit ja linkit estetään', async () => {
    const html = await user
      .post(`/api/reviews/${movieId}`)
      .send({ review: '<b>Hyvä</b>', rating: 5 });
    const link = await user
      .post(`/api/reviews/${movieId}`)
      .send({ review: 'Katso https://example.com', rating: 5 });

    expect(html.status).toBe(400);
    expect(link.status).toBe(400);
  });

  it('kelvollinen arvostelu tallentuu, toinen samasta elokuvasta palauttaa 409', async () => {
    const first = await user
      .post(`/api/reviews/${movieId}`)
      .send({ review: `Hyvä elokuva ${prefix}`, rating: 5 });
    const second = await user
      .post(`/api/reviews/${movieId}`)
      .send({ review: 'Toinen yritys', rating: 4 });

    expect(first.status).toBe(201);
    expect(first.body.review).toBeTruthy();
    expect(second.status).toBe(409);
  });

  it('julkinen haku palauttaa arvostelun ilman sähköposteja', async () => {
    const res = await request(app).get(`/api/reviews/${movieId}`);

    expect(res.status).toBe(200);
    expect(JSON.stringify(res.body)).toContain(`Hyvä elokuva ${prefix}`);
    expect(JSON.stringify(res.body)).not.toContain('@example.com');
  });
});
