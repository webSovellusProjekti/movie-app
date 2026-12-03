const TMDB_BASE_URL = 'https://api.themoviedb.org/3';

// Virhe, joka kertoo ulkoisen rajapinnan (TMDB) epäonnistuneen
export class UpstreamError extends Error {
  constructor(message) {
    super(message);
    this.name = 'UpstreamError';
    this.status = 502; // Bad Gateway
  }
}

// Hakee suosituimmat elokuvat TMDB API:sta
export async function getPopularMovies() {
  const apiKey = process.env.VITE_TMDB_API_KEY;

  // Tarkastaa, että API avain on asetettu muuttujiin
  if (!apiKey) {
    throw new Error('VITE_TMDB_API_KEY puuttuu');
  }

  // Pyyntö TMDB API:lle
  const response = await fetch(
    `${TMDB_BASE_URL}/movie/popular?api_key=${apiKey}&language=fi-FI`
  );

  // Tarkastaa, että onnistuiko pyyntö
  if (!response.ok) {
    throw new UpstreamError(`TMDB-pyyntö epäonnistui: ${response.status}`);
  }

  // Parsitaan vastaus JSON-muotoon
  const data = await response.json();
  return data.results ?? [];
}

// Hakee elokuvia nimen perusteella TMDB API:sta
export async function searchMovies(query, year) {
  const apiKey = process.env.VITE_TMDB_API_KEY;

  if (!apiKey) {
    throw new Error('VITE_TMDB_API_KEY puuttuu');
  }

  const params = new URLSearchParams({
    api_key: apiKey,
    query,
    language: 'fi-FI'
  });

  if (year) {
    params.set('year', String(year));
  }

  const response = await fetch(`${TMDB_BASE_URL}/search/movie?${params}`);

  if (!response.ok) {
    throw new UpstreamError(`TMDB-pyyntö epäonnistui: ${response.status}`);
  }

  const data = await response.json();
  const movies = data.results ?? [];

  // Jos vuosi on valittu, palautetaan vain kyseisen vuoden elokuvat
  if (year) {
    return movies.filter(movie =>
      movie.release_date?.startsWith(String(year))
    )
  }

  return movies;
}

// Hakee yhden elokuvan iedot ja näyttelijät TMDB API:sta
export async function getMovieDetails(id) {
  const apiKey = process.env.VITE_TMDB_API_KEY;

  if (!apiKey) {
    throw new Error('VITE_TMDB_API_KEY puuttuu');
  }

  const params = new URLSearchParams({
    api_key: apiKey,
    language: 'fi-FI',
    append_to_response: 'credits'
  });

  const response = await fetch(`${TMDB_BASE_URL}/movie/${id}?${params}`);

  if (response.status === 404) {
    return null; // Elokuvaa ei löytynyt
  }

  if (!response.ok) {
    throw new Error(`TMDB-pyyntö epäonnistui: ${response.status}`);
  }

  return response.json();
}

// Hakee elokuvia näyttelijän nimellä: ensin henkilö, sitten elokuvat
export async function searchMoviesByActor(name, year) {
  const apiKey = process.env.VITE_TMDB_API_KEY;

  if (!apiKey) {
    throw new Error('VITE_TMDB_API_KEY puuttuu');
  }

  // 1. Etsitään henkilö nimellä
  const personParams = new URLSearchParams({
    api_key: apiKey,
    query: name,
    language: 'fi-FI'
  });

  const personResponse = await fetch(`${TMDB_BASE_URL}/search/person?${personParams}`);

  if (!personResponse.ok) {
    throw new UpstreamError(`TMDB-pyyntö epäonnistui: ${personResponse.status}`);
  }

  const personData = await personResponse.json();
  const person = personData.results?.[0];

  // Ketään ei löytynyt
  if (!person) {
    return [];
  }

  // 2. Haetaan henkilön elokuvat suosituimmat järjestyksessä
  const movieParams = new URLSearchParams({
    api_key: apiKey,
    with_cast: String(person.id),
    sort_by: 'popularity.desc',
    language: 'fi-FI'
  });

  if (year) {
    movieParams.set('primary_release_year', String(year));
  }

  const movieResponse = await fetch(`${TMDB_BASE_URL}/discover/movie?${movieParams}`);

  if (!movieResponse.ok) {
    throw new UpstreamError(`TMDB-pyyntö epäonnistui: ${movieResponse.status}`);
  }

  const movieData = await movieResponse.json();
  return movieData.results ?? [];
}

// Hakee elokuvia ohjaajan nimellä: ensin henkilö, sitten hänen ohjatut elokuvat
export async function searchMoviesByDirector(name, year) {
  const apiKey = process.env.VITE_TMDB_API_KEY;

  if (!apiKey) {
    throw new Error('VITE_TMDB_API_KEY puuttuu');
  }

  // 1. Etsitään henkilö nimellä
  const personParams = new URLSearchParams({
    api_key: apiKey,
    query: name,
    language: 'fi-FI'
  });

  const personResponse = await fetch(`${TMDB_BASE_URL}/search/person?${personParams}`);

  if (!personResponse.ok) {
    throw new UpstreamError(`TMDB-pyyntö epäonnistui: ${personResponse.status}`);
  }

  const personData = await personResponse.json();
  const person = personData.results?.[0];

  if (!person) {
    return [];
  }

  // 2. Haetaan henkilön elokuvat ja suodatetaan ne, joissa hän on ohjaaja
  const creditsParams = new URLSearchParams({
    api_key: apiKey,
    language: 'fi-FI'
  });

  const creditsResponse = await fetch(
    `${TMDB_BASE_URL}/person/${person.id}/movie_credits?${creditsParams}`
  );

  if (!creditsResponse.ok) {
    throw new UpstreamError(`TMDB-pyyntö epäonnistui: ${creditsResponse.status}`);
  }

  const credits = await creditsResponse.json();

  const movies = (credits.crew ?? [])
    .filter((movie) => movie.job === 'Director')
    .filter((movie) => !year || movie.release_date?.startsWith(String(year)))
    .sort((a, b) => b.popularity - a.popularity);

  return movies;
}

// Hakee elokuvan lajin (genre-tunnisteen) ja valinnaisen vuoden perusteella
export async function searchMoviesByGenre(genreName, year) {
  const apiKey = process.env.VITE_TMDB_API_KEY;

  if (!apiKey) {
    throw new Error('VITE_TMDB_API_KEY puuttuu');
  }

  const genres = await getGenres();

  const genre = genres.find(
    (item) =>
      item.name.toLocaleLowerCase('fi-FI') ===
      String(genreName).trim().toLocaleLowerCase('fi-FI')
  );

  // Jos hakusana ei vastaa mitään lajityyppiä, palautetaan tyhjä lista
  if (!genre) {
    return [];
  }

  const params = new URLSearchParams({
    api_key: apiKey,
    with_genres: String(genre.id),
    sort_by: 'popularity.desc',
    language: 'fi-FI'
  });

  if (year) {
    params.set('primary_release_year', String(year));
  }

  const response = await fetch(`${TMDB_BASE_URL}/discover/movie?${params}`);

  if (!response.ok) {
    throw new UpstreamError(`TMDB-pyyntö epäonnistui: ${response.status}`);
  }

  const data = await response.json();
  return data.results ?? [];
}

// Hakee elokuvia pelkän vuoden perusteella
export async function searchMoviesByYear(year) {
  const apiKey = process.env.VITE_TMDB_API_KEY;

  if (!apiKey) {
    throw new Error('VITE_TMDB_API_KEY puuttuu');
  }

  const params = new URLSearchParams({
    api_key: apiKey,
    primary_release_year: String(year),
    sort_by: 'popularity.desc',
    language: 'fi-FI'
  });

  const response = await fetch(`${TMDB_BASE_URL}/discover/movie?${params}`);

  if (!response.ok) {
    throw new UpstreamError(`TMDB-pyyntö epäonnistui: ${response.status}`);
  }

  const data = await response.json();
  return data.results ?? [];
}

// Hakee elokuvalajien listan (tunniste ja nimi)
export async function getGenres() {
  const apiKey = process.env.VITE_TMDB_API_KEY;

  if (!apiKey) {
    throw new Error(`VITE_TMDB_API_KEY puuttuu`);
  }

  const params = new URLSearchParams({ api_key: apiKey, language: 'fi-FI' });
  const response = await fetch(`${TMDB_BASE_URL}/genre/movie/list?${params}`);

  if (!response.ok) {
    throw new UpstreamError(`TMDB-pyyntö epäonnistui: ${response.status}`);
  }

  const data = await response.json();
  return data.genres ?? [];
}
