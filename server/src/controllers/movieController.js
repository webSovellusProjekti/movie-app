import { getPopularMovies, searchMovies, getMovieDetails, searchMoviesByActor, searchMoviesByDirector, searchMoviesByGenre, searchMoviesByYear, getGenres } from '../services/tmdbService.js';

// TMDB-virheet ja tietokantavirheet välittyvät keskitetylle virheenkäsittelijälle (app.js)

// Hakee suosituimmat elokuvat TMDB API:sta ja palauttaa ne JSON-muodossa
export async function popularMovies(req, res) {
  const movies = await getPopularMovies();

  return res.status(200).json({ movies });
}

// Hakee elokuvia: yksi pääehto (q, actor, director tai genre), valinnainen year ja page
export async function search(req, res) {
  const { q, actor, director, genre, year, page } = req.query;
  console.log('MOVIE SEARCH:', req.query);

  const isText = (value) => typeof value === 'string' && value.trim() !== '';

  const conditions = [
    { value: q, run: (v, y, p) => searchMovies(v, y, p) },
    { value: actor, run: (v, y, p) => searchMoviesByActor(v, y, p) },
    { value: director, run: (v, y, p) => searchMoviesByDirector(v, y, p) },
    { value: genre, run: (v, y, p) => searchMoviesByGenre(v, y, p) }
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

  // Tarkistetaan sivunumero (TMDB sallii sivut 1-500)
  let pageValue = 1;

  if (page !== undefined) {
    if (
      typeof page !== 'string' ||
      !/^\d{1,3}$/.test(page) ||
      Number(page) < 1 ||
      Number(page) > 500
    ) {
      return res.status(400).json({ error: 'Virheellinen sivunumero.' });
    }

    pageValue = Number(page);
  }

  // Jos hakusanaa ei ole, haetaan pelkän vuoden perusteella
  if (conditions.length === 0) {
    if (!yearValue) {
      return res.status(400).json({ error: 'Hakusana tai vuosi puuttuu.' });
    }

    const result = await searchMoviesByYear(yearValue, pageValue);
    return res.status(200).json(result);
  }

  // Suoritetaan varsinainen hakusana + mahdollinen vuosirajaus
  const { value, run } = conditions[0];

  const result = await run(value.trim(), yearValue, pageValue);

  return res.status(200).json(result);
}

// Hakee elokuvalajit
export async function genres(req, res) {
  const list = await getGenres();

  return res.status(200).json({ genres: list });
}

// Hakee yhden elokuvan tiedot ja näyttelijät TMDB API:sta ja palauttaa ne JSON-muodossa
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
