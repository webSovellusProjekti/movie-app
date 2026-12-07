// Rate-limiting: estää salasanojen arvaamisen ja massarekisteröinnin
import rateLimit from 'express-rate-limit';

// Luo rajoittimien annetuilla asetuksilla (testit käyttävät omia pieniä rajoja)
export function createLimiter(options) {
  return rateLimit({
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (req, res) => {
      res.status(429).json({
        error: 'Liian monta yritystä. Yritä myöhemmin uudelleen.'
      });
    },
    ...options
  });
}

// Kirjautuminen ja rekisteröinnin rajoitin: 20 yritystä 15 minuutissa IP-osoitetta kohden
export const authLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  // Testit kirjautuvat kymmeniä kertoja samasta osoitteesta, joten Vitestissä rajoitin ohitetaan
  skip: () => Boolean(process.env.VITEST)
});
