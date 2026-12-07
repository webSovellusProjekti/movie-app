import { describe, it, expect } from 'vitest';
import express from 'express';
import request from 'supertest';
import { createLimiter, authLimiter } from '../src/middleware/rateLimiter.js';

describe('pyyntömäärän rajoitus', () => {
  it('neljäs pyyntö palauttaa 429 ja JSON-virheen, kun raja on kolme', async () => {
    const app = express();
    app.post('/yritys', createLimiter({ windowMs: 60 * 1000, limit: 3 }), (req, res) => {
      res.status(200).json({ ok: true });
    });

    for (let i = 0; i < 3; i++) {
      const res = await request(app).post('/yritys');

      expect(res.status).toBe(200);
    }

    const blocked = await request(app).post('/yritys');

    expect(blocked.status).toBe(429);
    expect(blocked.body.error).toBeTruthy();
  });

  it('kirjautumisen rajoitin on ohitettu Vitestissä, jotta muut testit eivät kaadu', async () => {
    const app = express();
    app.post('/yritys', authLimiter, (req, res) => {
      res.status(200).json({ ok: true });
    });

    for (let i = 0; i < 25; i++) {
      const res = await request(app).post('/yritys');

      expect(res.status).toBe(200);
    }
  });
});
