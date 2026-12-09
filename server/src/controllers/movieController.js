import { getPopularMovies, searchMovies, getMovieDetails, searchMoviesByActor, searchMoviesByDirector, searchMoviesByGenre, searchMoviesByYear, getGenres } from '../services/tmdbService.js';

// TMDB-virheet ja tietokantavirheet välittyvät keskitetylle virheenkäsittelijälle (app.js)

// Hakee suosituimmat elokuvat TMDB API:sta ja palauttaa ne JSON-muodossa
export async function popularMovies(req, res) {
  const movies = await getPopularMovies();

  return res.status(200).json({ movies });
}

// Hakee elokuvia: yksi pääehto (q, actor, director tai genre) ja valinnainen year
export async function search(req, res) {
  const { q, actor, director, genre, year } = req.query;
  console.log('MOVIE SEARCH:', req.query);

  const isText = (value) => typeof value === 'string' && value.trim() !== '';

  const conditions = [
    { value: q, run: (v, y) => searchMovies(v, y) },
    { value: actor, run: (v, y) => searchMoviesByActor(v, y) },
    { value: director, run: (v, y) => searchMoviesByDirector(v, y) },
    { value: genre, run: (v, y) => searchMoviesByGenre(v, y) }
  ].filter((c) => isText(c.value));

  // Tarkistetaan, ettei käytössä ole useampaa hakuehtoa
  if (conditions.length > 1) {
    return res.status(400).json({
      error: 'Käytä vain yhtä hakuehtoa kerrallaan.'
    });
  }

  // Tarkistetaan hakusanan pituus
  if (conditions.length === 1 && conditions[0].value.length > 100) {
    return res.status(400).json({
      error: 'Hakusana on liian pitkä.'
    });
  }

  // Tarkistetaan vuosi
  let yearValue;

  if (year !== undefined) {
    const maxYear = new Date().getFullYear() + 1;

    if (
      typeof year !== 'string' ||
      !/^\d{4}$/.test(year) ||
      Number(year) < 1888 ||
      Number(year) > maxYear
    ) {
      return res.status(400).json({ error: 'Virheellinen vuosi.' });
    }

    yearValue = year;
  }

  // Jos hakusanaa ei ole, haetaan pelkän vuoden perusteella
  if (conditions.length === 0) {
    if (!yearValue) {
      return res.status(400).json({ error: 'Hakusana tai vuosi puuttuu.' });
    }

    const movies = await searchMoviesByYear(yearValue);
    return res.status(200).json({ movies });
  }

  // Suoritetaan varsinainen hakusana + mahdollinen vuosirajaus
  const { value, run } = conditions[0];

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

