import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { pool } from '../src/db.js';

// Jokainen ajo käyttää omaa etuliitettä, joten ajot eivät törmää toisiinsa
const prefix = `gr${Date.now()}`;
const password = 'Testi123!';
const movieId = 603;
const groupText = 'Ryhmän oma arvostelu';
const publicText = 'Julkinen arvostelu';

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

describe('ryhmän arvostelut (reviews.group_id)', () => {
  let a; // ryhmän luoja
  let b; // liittyy ryhmään
  let c; // ei jäsen
  let groupId;

  beforeAll(async () => {
    a = await createUser('a');
    b = await createUser('b');
    c = await createUser('c');

    const group = await a.post('/api/groups').send({ name: 'Arvostelijat', visibility: 'public' });
    groupId = group.body.group.id;

    await b.post(`/api/groups/${groupId}/join`).expect(201);
  });

  afterAll(async () => {
    // Arvostelut ensin, sitten ryhmät, koska ne viittaavat käyttäjiin
    await pool.query(
      `DELETE FROM reviews WHERE user_id IN (SELECT id FROM users WHERE username LIKE $1)`,
      [`${prefix}%`]
    );
    await pool.query(
      `DELETE FROM groups WHERE created_by IN (SELECT id FROM users WHERE username LIKE $1)`,
      [`${prefix}%`]
    );
    await pool.query(`DELETE FROM users WHERE username LIKE $1`, [`${prefix}%`]);
  });

  it('jäsen voi julkaista ryhmän arvostelun', async () => {
    const res = await a
      .post(`/api/reviews/${movieId}`)
      .send({ review: groupText, rating: 4, groupId });

    expect(res.status).toBe(201);
    expect(res.body.review.group_id).toBe(groupId);

    // Näkyvyys asetetaan palvelimella, ei asiakkaan lähettämänä
    const row = await pool.query(
      `SELECT visibility FROM reviews WHERE group_id = $1 AND user_id = (SELECT id FROM users WHERE username = $2)`,
      [groupId, `${prefix}_a`]
    );

    expect(row.rows[0].visibility).toBe('group');
  });

  it('sama käyttäjä voi julkaista myös julkisen arvostelun samasta elokuvasta', async () => {
    const res = await a.post(`/api/reviews/${movieId}`).send({ review: publicText, rating: 5 });

    expect(res.status).toBe(201);
  });

  it('toinen arvostelu samaan ryhmään samasta elokuvasta palauttaa 409', async () => {
    const res = await a
      .post(`/api/reviews/${movieId}`)
      .send({ review: groupText, rating: 3, groupId });

    expect(res.status).toBe(409);
  });

  it('ei-jäsen ei voi julkaista ryhmän arvostelua', async () => {
    const res = await c
      .post(`/api/reviews/${movieId}`)
      .send({ review: groupText, rating: 4, groupId });

    expect(res.status).toBe(404);
  });

  it('virheellinen groupId palauttaa 400', async () => {
    for (const bad of ['abc', 0, -1, 1.5, '5']) {
      const res = await a
        .post(`/api/reviews/${movieId}`)
        .send({ review: groupText, rating: 4, groupId: bad });

      expect(res.status).toBe(400);
    }
  });

  it('olematon ryhmä palauttaa 404', async () => {
    const res = await a
      .post(`/api/reviews/${movieId}`)
      .send({ review: groupText, rating: 4, groupId: 999999999 });

    expect(res.status).toBe(404);
  });

  it('julkinen lista ei sisällä ryhmän arvostelua', async () => {
    const res = await request(app).get(`/api/reviews/${movieId}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.reviews)).toBe(true);
    expect(JSON.stringify(res.body)).toContain(publicText);
    expect(JSON.stringify(res.body)).not.toContain(groupText);
  });

  it('ryhmän arvostelut ilman kirjautumista palauttavat 401', async () => {
    const res = await request(app).get(`/api/reviews/${movieId}?groupId=${groupId}`);

    expect(res.status).toBe(401);
  });

  it('ryhmän arvostelut ei-jäsenelle palauttavat 404', async () => {
    const res = await c.get(`/api/reviews/${movieId}?groupId=${groupId}`);

    expect(res.status).toBe(404);
  });

  it('ryhmän luoja näkee vain ryhmän arvostelut', async () => {
    const res = await a.get(`/api/reviews/${movieId}?groupId=${groupId}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.reviews)).toBe(true);
    expect(JSON.stringify(res.body)).toContain(groupText);
    expect(JSON.stringify(res.body)).not.toContain(publicText);
  });

  it('liittynyt jäsen näkee ryhmän arvostelut', async () => {
    const res = await b.get(`/api/reviews/${movieId}?groupId=${groupId}`);

    expect(res.status).toBe(200);
    expect(JSON.stringify(res.body)).toContain(groupText);
  });

  it('virheellinen groupId hakuparametrina palauttaa 400', async () => {
    const res = await a.get(`/api/reviews/${movieId}?groupId=abc`);

    expect(res.status).toBe(400);
  });
});
