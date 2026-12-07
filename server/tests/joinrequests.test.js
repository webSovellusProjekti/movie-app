import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import app from '../src/app.js';
import { pool } from '../src/db.js';

// Jokainen ajo käyttää omaa etuliitettä, joten ajot eivät törmää toisiinsa
const prefix = `jr${Date.now()}`;
const password = 'Testi123!';

async function createUser(name) {
  const agent = request.agent(app);
  const username = `${prefix}_${name}`;

  const reg = await agent
    .post('/api/auth/register')
    .send({ username, email: `${username}@example.com`, password })
    .expect(201);

  await agent.post('/api/auth/login').send({ username, password }).expect(200);

  return { agent, id: reg.body.user.id, username };
}

describe('yksityisen ryhmän liittymispyyntö ja hyväksyntä', () => {
  let admin;
  let b;
  let c;
  let groupId;
  let token;

  beforeAll(async () => {
    admin = await createUser('admin');
    b = await createUser('b');
    c = await createUser('c');

    const group = await admin.agent
      .post('/api/groups')
      .send({ name: 'Yksityinen', visibility: 'private' });
    groupId = group.body.group.id;

    const invite = await admin.agent.post(`/api/groups/${groupId}/invite`);
    token = invite.body.token;
  });

  afterAll(async () => {
    // Ryhmät ensin, koska created_by viittaa käyttäjiin
    await pool.query(
      `DELETE FROM groups WHERE created_by IN (SELECT id FROM users WHERE username LIKE $1)`,
      [`${prefix}%`]
    );
    await pool.query(`DELETE FROM users WHERE username LIKE $1`, [`${prefix}%`]);
  });

  it('ylläpitäjä saa kutsulinkin tokenin', () => {
    expect(token).toMatch(/^[0-9a-f]{48}$/);
  });

  it('kutsulinkillä näkee vain ryhmän nimen', async () => {
    const res = await b.agent.get(`/api/groups/invite/${token}`);

    expect(res.status).toBe(200);
    expect(res.body.group.name).toBe('Yksityinen');
  });

  it('liittymispyynnön voi lähettää, toinen kerta palauttaa 409', async () => {
    const first = await b.agent.post(`/api/groups/invite/${token}/request`);
    const second = await b.agent.post(`/api/groups/invite/${token}/request`);

    expect(first.status).toBe(201);
    expect(second.status).toBe(409);
  });

  it('pyynnön jättänyt ei vielä näe ryhmää', async () => {
    const res = await b.agent.get(`/api/groups/${groupId}`);

    expect(res.status).toBe(404);
  });

  it('toinen käyttäjä lähettää pyynnön', async () => {
    const res = await c.agent.post(`/api/groups/invite/${token}/request`);

    expect(res.status).toBe(201);
  });

  it('ei-ylläpitäjä ei näe pyyntölistaa', async () => {
    const res = await b.agent.get(`/api/groups/${groupId}/requests`);

    expect(res.status).toBe(404);
  });

  it('ylläpitäjä näkee molemmat pyynnöt ilman sähköposteja', async () => {
    const res = await admin.agent.get(`/api/groups/${groupId}/requests`);
    const names = res.body.requests.map((r) => r.username);

    expect(res.status).toBe(200);
    expect(names).toContain(b.username);
    expect(names).toContain(c.username);
    expect(JSON.stringify(res.body)).not.toContain('@example.com');
  });

  it('ei-ylläpitäjä ei voi hyväksyä pyyntöä', async () => {
    const res = await c.agent.post(`/api/groups/${groupId}/requests/${b.id}/approve`);

    expect(res.status).toBe(404);
  });

  it('ylläpitäjä hyväksyy pyynnön ja käyttäjästä tulee jäsen', async () => {
    const res = await admin.agent.post(`/api/groups/${groupId}/requests/${b.id}/approve`);
    const group = await b.agent.get(`/api/groups/${groupId}`);

    expect(res.status).toBe(200);
    expect(group.status).toBe(200);
    expect(group.body.group.is_member).toBe(true);
  });

  it('jo käsitellyn pyynnön hyväksyntä palauttaa 404', async () => {
    const res = await admin.agent.post(`/api/groups/${groupId}/requests/${b.id}/approve`);

    expect(res.status).toBe(404);
  });

  it('ylläpitäjä hylkää pyynnön eikä käyttäjästä tule jäsentä', async () => {
    const res = await admin.agent.post(`/api/groups/${groupId}/requests/${c.id}/reject`);
    const group = await c.agent.get(`/api/groups/${groupId}`);

    expect(res.status).toBe(200);
    expect(group.status).toBe(404);
  });

  it('käsitellyt pyynnöt poistuvat odottavien listalta', async () => {
    const res = await admin.agent.get(`/api/groups/${groupId}/requests`);

    expect(res.body.requests).toHaveLength(0);
  });
});
