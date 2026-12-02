// Rakentaa Express-sovelluksen ja määrittelee, mitä se osaa tehdä

import express from 'express';
import cors from 'cors';
import { pool } from './db.js';
import { sessionMiddleware } from './config/session.js';
import authRoutes from './routes/authRoutes.js';
import movieRoutes from './routes/movieRoutes.js';
import groupRoutes from './routes/groupRoutes.js';
import reviewRoutes from './routes/reviewRoutes.js';
import helmet from 'helmet';
import listRoutes from './routes/listRoutes.js'

const app = express();

// Security headers ja Content-Security-Policy (CSP)
// Sallitaan vain ne ulkoiset osoitteet, joita sivu oikeasti käyttää:
// Bootstrap jsdeliverista ja elokuvat TMDB:ltä
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", 'https://cdn.jsdelivr.net'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://cdn.jsdelivr.net'],
        imgSrc: ["'self'", 'data:', 'https://image.tmdb.org'],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"]
      }
    }
  })
);

app.use(cors());
app.use(express.json());

app.set('trust proxy', 1);

app.use(sessionMiddleware);
app.use('/api/auth', authRoutes); // autentikointi routet
app.use('/api/movies', movieRoutes); // elokuvien routet
app.use('/api/groups', groupRoutes); // ryhmien routet
app.use('/api/lists', listRoutes); // listojen routet
app.use('/api/reviews', reviewRoutes); // arvosteluiden routet
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.get('/api/health/db', async (req, res) => {
  try {
    await pool.query('SELECT 1');

    res.json({
      status: 'ok',
      database: 'connected'
    });
  } catch (err) {
    console.error('Database health check failed:', err.message);

    res.status(503).json({
      status: 'error',
      database: 'unreachable'
    });
  }
});

// Tuntematon /api-osoite palauttaa JSON-virheen HTML-sivun sijaan
app.use('/api', (req, res) => {
  res.status(404).json({
    error: 'Reittiä ei löytynyt.'
  });
});

// Keskitetty virheenkäsittely, tämän pitää olla viimeinen app.use
// Neljä parametria tarvitaan, jotta Express tunnistaa tämän virheenkäsittelijäksi
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  // Jos vastaus on jo lähtenyt, annetaan Expressin oletuskäsittelijän hoitaa asia
  if (res.headersSent) {
    return next(err);
  }

  // Virheellinen JSON pyynnön rungossa
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: 'Virheellinen JSON.'
    });
  }

  // Ulkoisen rajapinnan (TMDB) virhe
  if (err.name === 'UpstreamError') {
    console.error('Upstream error:', err.message);
    return res.status(502).json({
      error: 'Ulkoisen palvelun kutsu epäonnistui.'
    });
  }

  // Uniikkirikkomus tietokannassa (esim. sama arvostelu kahdesti)
  if (err.code === '23505') {
    return res.status(409).json({
      error: 'Tieto on jo olemassa.'
    });
  }

  // Todellinen virhe kirjataan palvelimen lokiin, selaimelle ei kerrota yksityiskohtia
  console.error('Unhandled error:', err);

  res.status(500).json({
    error: 'Palvelinvirhe.'
  });
});

export default app;
