import { getPopularMovies, searchMovies, getMovieDetails, searchMoviesByActor, searchMoviesByDirector, searchMoviesByGenre, getGenres } from '../services/tmdbService.js';
import { createReview as saveReview } from '../services/reviewService.js'

// TMDB-virheet ja tietokantavirheet välittyvät keskitetylle virheenkäsittelijälle (app.js)

// Hakee suosituimmat elokuvat TMDB API:sta ja palauttaa ne JSON-muodossa
export async function popularMovies(req, res) {
  const movies = await getPopularMovies();

  return res.status(200).json({ movies });
}

// Hakee elokuvia: yksi pääehto (q, actor, director tai genre) ja valinnainen year
export async function search(req, res) {
  const { q, actor, director, genre, year } = req.query;

  const isText = (value) => typeof value === 'string' && value.trim() !== '';

  const conditions = [
    { value: q, run: (v, y) => searchMovies(v, y) },
    { value: actor, run: (v) => searchMoviesByActor(v) },
    { value: director, run: (v) => searchMoviesByDirector(v) },
    { value: genre, run: (v, y) => searchMoviesByGenre(v, y), isGenre: true }
  ].filter((c) => isText(c.value));

  if (conditions.length === 0) {
    return res.status(400).json({ error: 'Hakusana puuttuu.' });
  }

  if (conditions.length > 1) {
    return res.status(400).json({ error: 'Käytä vain yhtä hakuehtoa kerrallaan.' });
  }

  const { value, run, isGenre } = conditions[0];

  if (value.length > 100) {
    return res.status(400).json({ error: 'Hakusana on liian pitkä.' });
  }

  // Lajin tunniste on pelkkä numero
  if (isGenre && !/^\d+$/.test(value.trim())) {
    return res.status(400).json({ error: 'Virheellinen lajin tunniste.' });
  }

  // Vuosi on valinnainen: nelinumeroinen, 1888 - ensi Vuosi
  let yearValue;
  if (year !== undefined) {
    const maxYear = new Date().getFullYear() + 1;
    if (typeof year !== 'string' || !/^\d{4}$/.test(year) || Number(year) < 1888 || Number(year) > maxYear) {
      return res.status(400).json({ error: 'Virheellinen vuosi.' });
    }
    yearValue = year;
  }

  const movies = await run(value.trim(), yearValue);

  return res.status(200).json({ movies });
}

// Hakee elokuvalajit
export async function genres(req, res) {
  const list = await getGenres();

  return res.status(200).json({ genres: list });
}

// Hakee yhden elokuvan teidot ja näyttelijät TMDB API:sta ja palauttaa ne JSON-muodossa
export async function movieDetails(req, res) {
  const { id } = req.params;

  // Vain numeromuotoinen tunniste hyväksytään
  if (!/^\d+$/.test(id)) {
    return res.status(400).json({
      error: 'Virheellinen elokuvan tunniste.'
    });
  }

  const movie = await getMovieDetails(id);

  if (!movie) {
    return res.status(404).json({
      error: 'Elokuvaa ei löytynyt.'
    });
  }

  return res.status(200).json({ movie });
}

// Tallentaa käyttäjän julkisen arvostelun
export async function createReview(req, res) {
  const { id } = req.params;
  const { review } = req.body;

  // Tarkistetaan elokuvan tunniste
  if (!/^\d+$/.test(id)) {
    return res.status(400).json({
      error: 'Virheellinen elokuvan tunniste.'
    });
  }

  // Tarkistetaan arvostelun sisältö
  if (typeof review !== 'string' || !review.trim()) {
    return res.status(400).json({
      error: 'Arvostelu ei voi olla tyhjä.'
    });
  }

  if (review.length > 5000) {
    return res.status(400).json({
      error: 'Arvostelu voi sisältää enintään 5000 merkkiä.'
    });
  }

  // Estetään HTML-tagit
  if (/<[^>]*>/.test(review)) {
    return res.status(400).json({
      error: 'Arvostelu ei voi sisältää HTML-tageja.'
    });
  }

  // Estetään linkit
  if (/(https?:\/\/|www\.)/i.test(review)) {
    return res.status(400).json({
      error: 'Arvostelu ei voi sisältää linkkejä.'
    });
  }

  try {
    const savedReview = await saveReview({
      tmdbId: Number(id),
      userId: req.session.user.id,
      body: review.trim()
    });

    return res.status(201).json({
      message: 'Arvostelu julkaistiin onnistuneesti.',
      review: savedReview
    });

  } catch (err) {
    // Käyttäjä on jo arvostellut saman elokuvan
    if (err.code === '23505') {
      return res.status(409).json({
        error: 'Olet jo julkaissut arvostelun tästä elokuvasta.'
      });
    }

    // Muut virheet käsittelee keskitetty virheenkäsittelijä
    throw err;
  }
}
