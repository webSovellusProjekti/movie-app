import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { pool } from '../src/db.js';

// Jokainen ajo käyttää omaa etuliitettä, joten ajot eivät törmää toisiinsa
const prefix = `ld${Date.now()}`;
const password = 'Testi123!';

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

describe('listan kuvaus (lists.description)', () => {
  let a; // listan omistaja ja ryhmän luoja
  let b; // toinen käyttäjä, liittyy ryhmään
  let c; // ei jäsen
  let listId;
  let groupId;
  let groupListId;

  beforeAll(async () => {
    a = await createUser('a');
    b = await createUser('b');
    c = await createUser('c');

    const group = await a.post('/api/groups').send({ name: 'Listaajat', visibility: 'public' });
    groupId = group.body.group.id;

    await b.post(`/api/groups/${groupId}/join`).expect(201);
  });

  afterAll(async () => {
    // Ryhmät ensin (niiden listat poistuvat mukana), sitten käyttäjät
    await pool.query(
      `DELETE FROM groups WHERE created_by IN (SELECT id FROM users WHERE username LIKE $1)`,
      [`${prefix}%`]
    );
    await pool.query(`DELETE FROM users WHERE username LIKE $1`, [`${prefix}%`]);
  });

  it('listan voi luoda kuvauksella ja kuvaus siistitään', async () => {
    const res = await a.post('/api/lists').send({ name: 'Suosikit', description: '  Parhaat elokuvat  ' });

    expect(res.status).toBe(201);
    expect(res.body.list.description).toBe('Parhaat elokuvat');

    listId = res.body.list.id;
  });

  it('kuvaus on valinnainen: puuttuva ja tyhjä teksti tallentuvat tyhjänä', async () => {
    const without = await a.post('/api/lists').send({ name: 'Ilman kuvausta' });
    const empty = await a.post('/api/lists').send({ name: 'Tyhjä kuvaus', description: '   ' });

    expect(without.status).toBe(201);
    expect(without.body.list.description).toBeNull();
    expect(empty.status).toBe(201);
    expect(empty.body.list.description).toBeNull();
  });

  it('500 merkkiä sallitaan, 501 palauttaa 400', async () => {
    const ok = await a.post('/api/lists').send({ name: 'Raja', description: 'a'.repeat(500) });
    const tooLong = await a.post('/api/lists').send({ name: 'Liian pitkä', description: 'a'.repeat(501) });

    expect(ok.status).toBe(201);
    expect(tooLong.status).toBe(400);
  });

  it('ei-tekstimuotoinen kuvaus palauttaa 400', async () => {
    const res = await a.post('/api/lists').send({ name: 'Numero', description: 123 });

    expect(res.status).toBe(400);
  });

  it('kuvaus palautetaan käyttäjän listojen tiedoissa', async () => {
    const res = await a.get('/api/lists');

    expect(res.status).toBe(200);

    const list = res.body.lists.find(item => item.id === listId);

    expect(list.description).toBe('Parhaat elokuvat');
  });

  it('omistaja voi muokata kuvausta ja tyhjentää sen', async () => {
    const updated = await a.patch(`/api/lists/${listId}`).send({ description: 'Uusi kuvaus' });
    const cleared = await a.patch(`/api/lists/${listId}`).send({ description: null });

    expect(updated.status).toBe(200);
    expect(updated.body.list.description).toBe('Uusi kuvaus');
    expect(cleared.status).toBe(200);
    expect(cleared.body.list.description).toBeNull();
  });

  it('muokkaus ilman kuvausta tai liian pitkällä kuvauksella palauttaa 400', async () => {
    const missing = await a.patch(`/api/lists/${listId}`).send({});
    const tooLong = await a.patch(`/api/lists/${listId}`).send({ description: 'a'.repeat(501) });

    expect(missing.status).toBe(400);
    expect(tooLong.status).toBe(400);
  });

  it('toinen käyttäjä ei voi muokata kuvausta (404) eikä kuvaus muutu', async () => {
    await a.patch(`/api/lists/${listId}`).send({ description: 'Omistajan kuvaus' }).expect(200);

    const res = await b.patch(`/api/lists/${listId}`).send({ description: 'Vieras' });

    expect(res.status).toBe(404);

    const lists = await a.get('/api/lists');
    const list = lists.body.lists.find(item => item.id === listId);

    expect(list.description).toBe('Omistajan kuvaus');
  });

  it('muokkaus ilman kirjautumista palauttaa 401 ja virheellinen tunniste 404', async () => {
    const anonymous = await request(app).patch(`/api/lists/${listId}`).send({ description: 'x' });
    const invalid = await a.patch('/api/lists/abc').send({ description: 'x' });

    expect(anonymous.status).toBe(401);
    expect(invalid.status).toBe(404);
  });

  it('kuvaus näkyy julkisella jaetulla listalla', async () => {
    const created = await a
      .post('/api/lists')
      .send({ name: 'Julkinen', description: 'Kaikille näkyvä', visibility: 'public' });

    const res = await request(app).get(`/api/lists/jaettu/${created.body.list.id}`);

    expect(res.status).toBe(200);
    expect(res.body.list.description).toBe('Kaikille näkyvä');
  });

  it('ryhmän listalle voi antaa kuvauksen ja ryhmän jäsen voi muokata sitä', async () => {
    const created = await a
      .post(`/api/groups/${groupId}/lists`)
      .send({ name: 'Ryhmän lista', description: 'Yhteinen lista' });

    expect(created.status).toBe(201);
    expect(created.body.list.description).toBe('Yhteinen lista');

    groupListId = created.body.list.id;

    const edited = await b.patch(`/api/lists/${groupListId}`).send({ description: 'Jäsenen muokkaama' });

    expect(edited.status).toBe(200);
    expect(edited.body.list.description).toBe('Jäsenen muokkaama');
  });

  it('ryhmän listan kuvausta ei voi muokata ryhmän ulkopuolinen (404)', async () => {
    const res = await c.patch(`/api/lists/${groupListId}`).send({ description: 'Vieras' });

    expect(res.status).toBe(404);
  });
});
