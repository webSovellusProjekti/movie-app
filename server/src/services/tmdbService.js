const TMDB_BASE_URL = 'https://api.themoviedb.org/3';

// Virhe, joka kertoo ulkoisen rajapinnan (TMDB) epäonnistuneen
export class UpstreamError extends Error {
  constructor(message) {
    super(message);
    this.name = 'UpstreamError';
    this.status = 502; // Bad Gateway
  }
}

const PAGE_SIZE = 20; // TMDB API:n oletussivukoko

// Jakaa valmiin elokuvalistan sivuihin (sama sivukoko kuin TMDB:llä)
function paginate(movies, page) {
  const totalPages = Math.max(1, Math.ceil(movies.length / PAGE_SIZE));
  const start = (page - 1) * PAGE_SIZE;

  return {
    movies: movies.slice(start, start + PAGE_SIZE),
    page,
    totalPages
  };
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
export async function searchMovies(query, year, page = 1) {
  const apiKey = process.env.VITE_TMDB_API_KEY;

  if (!apiKey) {
    throw new Error('VITE_TMDB_API_KEY puuttuu');
  }

  const params = new URLSearchParams({
    api_key: apiKey,
    query,
    language: 'fi-FI',
    page: String(page)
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

  return { movies, page, totalPages: data.total_pages ?? 1 };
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
export async function searchMoviesByActor(name, year, page = 1) {
  const apiKey = process.env.VITE_TMDB_API_KEY;

  if (!apiKey) {
    throw new Error('VITE_TMDB_API_KEY puuttuu');
  }

  const searchTerm = String(name).trim().toLocaleLowerCase('fi-FI');

  // 1. Etsitään henkilö nimellä
  const personParams = new URLSearchParams({
    api_key: apiKey,
    query: name,
    language: 'fi-FI',
    page: '1'
  });

  const personResponse = await fetch(`${TMDB_BASE_URL}/search/person?${personParams}`);

  if (!personResponse.ok) {
    throw new UpstreamError(`TMDB-pyyntö epäonnistui: ${personResponse.status}`);
  }

  const firstPage = await personResponse.json();
  let people = firstPage.results ?? [];

  // Haetaan tarvittaessa lisää henkilöhaun sivuja
  const totalPages = Math.min(firstPage.total_pages ?? 1, 5);

  for (let page = 2; page <= totalPages; page++) {
    personParams.set('page', String(page));

    const response = await fetch(
      `${TMDB_BASE_URL}/search/person?${personParams}`
    );

    if (!response.ok) {
      throw new UpstreamError(`TMDB-pyyntö epäonnistui: ${response.status}`);
    }

    const data = await response.json();
    people = [...people, ...(data.results ?? [])];
  }

  // Otetaan mukaan kaikki henkilöt, joiden nimi sisältää hakusanan
  const matchingPeople = people.filter((person) =>
    person.name.toLocaleLowerCase('fi-FI').includes(searchTerm))
    .sort((a, b) => b.popularity - a.popularity)
    .slice(0, 20);

  if (matchingPeople.length === 0) {
    return paginate([], page);
  }

  // 2. Haetaan henkilön elokuvat
  const allMovies = [];
  const addedMoviesId = new Set();

  for (const person of matchingPeople){
    const creditsParams = new URLSearchParams({
      api_key: apiKey,
      language: 'fi-FI'
    });

    const creditsResponse = await fetch(
      `${TMDB_BASE_URL}/person/${person.id}/movie_credits?${creditsParams}`
    );

    if(!creditsResponse.ok) {
      throw new UpstreamError(`TMDB-pyyntö epäonnistui: ${creditsResponse.status}`);
    }

    const credits = await creditsResponse.json();

    // Näyttelijän elokuvat aakkosjärjestyksessä
    const movies = (credits.cast ?? [])
      .filter((movie) =>
        !year || movie.release_date?.startsWith(String(year))
      )
      .sort((a, b) =>
      (b.release_date ?? '').localeCompare(a.release_date ?? '')
    );

    // Lisätään elokuvat tuloksiin, tarkistetaan ettei ole kahdesti
    for (const movie of movies) {
      if(!addedMoviesId.has(movie.id)) {
        addedMoviesId.add(movie.id);
        allMovies.push(movie);
      }
    }
  }

  return paginate(allMovies, page);
}

// Hakee elokuvia ohjaajan nimellä: ensin henkilö, sitten hänen ohjatut elokuvat
export async function searchMoviesByDirector(name, year, page = 1) {
  const apiKey = process.env.VITE_TMDB_API_KEY;

  if (!apiKey) {
    throw new Error('VITE_TMDB_API_KEY puuttuu');
  }

  const searchTerm = String(name).trim().toLocaleLowerCase('fi-FI');

  // 1. Etsitään henkilö nimellä
  const personParams = new URLSearchParams({
    api_key: apiKey,
    query: name,
    language: 'fi-FI',
    page: '1'
  });

  const personResponse = await fetch(`${TMDB_BASE_URL}/search/person?${personParams}`);

  if (!personResponse.ok) {
    throw new UpstreamError(`TMDB-pyyntö epäonnistui: ${personResponse.status}`);
  }

  const firstPage = await personResponse.json();
  let people = firstPage.results ?? [];

  // Haetaan enintään viisi henkilöhaun sivua
  const totalPages = Math.min(firstPage.total_pages ?? 1, 5);

  for (let page = 2; page <= totalPages; page++) {
    personParams.set('page', String(page));

    const response = await fetch(
      `${TMDB_BASE_URL}/sLoppuesityksetearch/person?${personParams}`
    );

    if (!response.ok) {
      throw new UpstreamError(`TMDB-pyyntö epäonnistui: ${response.status}`);
    }

    const data = await response.json();
    people = [...people, ...(data.results ?? [])];
  }

  // Suodatetaan osittain sopivat nimet, valitaan 20 suosituinta
  const matchingPeople = people
    .filter((person) =>
      person.name.toLocaleLowerCase('fi-FI').includes(searchTerm)
    )
    .sort((a, b) => b.popularity - a.popularity)
    .slice(0, 20);

  if (matchingPeople.length === 0) {
    return paginate([], page);
  }

  // 2. Haetaan henkilön elokuvat ja suodatetaan ne, joissa hän on ohjaaja
  const allMovies = [];
  const addedMoviesId = new Set();

  for (const person of matchingPeople) {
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
      .sort((a, b) => (b.release_date ?? '').localeCompare(a.release_date ?? ''));

    // Lisätään elokuvat tuloksiin
    for (const movie of movies) {
      if (!addedMoviesId.has(movie.id)) {
        addedMoviesId.add(movie.id);
        allMovies.push(movie);
      }
    }
  }

  return paginate(allMovies, page);
}


// Hakee elokuvan lajin (genre-tunnisteen) ja valinnaisen vuoden perusteella
export async function searchMoviesByGenre(genreName, year, page = 1) {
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
    return { movies: [], page, totalPages: 1 };
  }

  const params = new URLSearchParams({
    api_key: apiKey,
    with_genres: String(genre.id),
    sort_by: 'popularity.desc',
    language: 'fi-FI',
    page: String(page)
  });

  if (year) {
    params.set('primary_release_year', String(year));
  }

  const response = await fetch(`${TMDB_BASE_URL}/discover/movie?${params}`);

  if (!response.ok) {
    throw new UpstreamError(`TMDB-pyyntö epäonnistui: ${response.status}`);
  }

  const data = await response.json();

  return {
    movies: data.results ?? [],
    page,
    totalPages: data.total_pages ?? 1
    };
}

// Hakee elokuvia pelkän vuoden perusteella
export async function searchMoviesByYear(year, page = 1) {
  const apiKey = process.env.VITE_TMDB_API_KEY;

  if (!apiKey) {
    throw new Error('VITE_TMDB_API_KEY puuttuu');
  }

  const params = new URLSearchParams({
    api_key: apiKey,
    primary_release_year: String(year),
    sort_by: 'popularity.desc',
    language: 'fi-FI',
    page: String(page)
  });

  const response = await fetch(`${TMDB_BASE_URL}/discover/movie?${params}`);

  if (!response.ok) {
    throw new UpstreamError(`TMDB-pyyntö epäonnistui: ${response.status}`);
  }

  const data = await response.json();

  return {
    movies: data.results ?? [],
    page,
    totalPages: data.total_pages ?? 1
    };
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
