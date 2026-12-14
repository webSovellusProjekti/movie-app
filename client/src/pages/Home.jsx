import React from 'react'
import { useState, useEffect } from 'react'
import MovieCard from '../components/MovieCard'
import { api } from '../services/api' //api-funktion käyttämiseen
import './Home.css'
import { useAuth } from '../context/AuthProvider' //Kirjautuneen tarkistukseen

export default function Home() {
  //Tuodaan elokuvien tiedot, yksi kerrallaan
  const [searchTerm, setSearchTerm] = useState('')

  // Valittu hakutyyppi
  const [selectedType, setSelectedType] = useState('all')

  // Valittu julkaisuvuosi
  const [selectedYear, setSelectedYear] = useState('')

  // Luodaan vuosilista nykyisestä vuodesta vuoteen 1888
  const currentYear = new Date().getFullYear();

  const years = [];

  for (let year = currentYear; year >= 1888; year--) {
    years.push(year);
  }

  //Tyhjä hakurivi
  const [movies, setMovies] = useState([])

  //Sivun vaihto (20 elokuvaa per sivu)
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Käyttäjän omat listat
  const [userLists, setUserLists] = useState([])

  // Ryhmien listat
  const [groupLists, setGroupLists] = useState([]);

  //Tarkistetaan kirjautuminen
  const { user } = useAuth();

  // Onnistuneesta elokuvan lisäämisestä listalle
  const [successMovieId, setSuccessMovieId] = useState(null);

  // Onko elokuva jo listalla
  const [alreadyAddedMovieId, setAlreadyAddedMovieId] = useState(null);

  //Haetaan elokuvien tiedot Backendin kautta
  async function fetchMovies() {
    try {
    //Kutsutaan api-funktiota ja pyydetään tietoja. Api funktiolla kootaan toiminnalisuudet yhteen paikkaan ja tässä pyydetään tietoja frontendille backendiltä.
    const data = await api('/movies/popular');
    //Sijoitetaan tieto movies tilaan. (epäonnistuessa ??[] = Jos data.movies on null/undefined, asetetaan tilalle tyhjä taulukko [])
    setMovies(data.movies ?? [])
    // Suosittujen elokuvien lista on yksi sivu
    setTotalPages(1)
    }
    //Virhetilanteessa tulee tyhjä taulukko
    catch (error) {
      console.error('Elokuvien hakeminen epäonnistui:', error)
      setMovies([])
      setTotalPages(1)
    }
  }

  //Hakusana toiminto backendin kautta
  async function searchMovies(page = 1) {
    const search = searchTerm.trim();
    const year = selectedYear;

    //Katsotaan onko hakusanaa ja vuotta
    if (!search && !year) {
      //Jos hakusanaa ja vuotta ei ole niin tulee suositut elokuvat näkyviin
      await fetchMovies()
      //laitetaan sivunumerointi
      setCurrentPage(1)
      return
    }

    try {
        // Muodostetaan hakupyynnön parametrit
      const params = new URLSearchParams();
      params.set('page', page);

        // Jos hakusana on tyhjä, haetaan pelkän vuoden perusteella
        if (!search) {
          params.set('year', year);
          const data = await api(`/movies/search?${params}`)
          setMovies(data.movies ?? [])
          setTotalPages(data.totalPages ?? 1)
          setCurrentPage(page)
          return
        }

        if (selectedType === 'title') {
          params.set('q', search);
        } else {
          params.set(selectedType, search)
        }

        if (year) {
          params.set('year', year)
        }

        // Jos valitaan kaikki hakutyypit, suoritetaan neljä hakua
        if (selectedType === 'all') {
          const yearQuery = year ? `&year=${year}` : '';
          const pageQuery = `&page=${page}`;
          const encodedSearch = encodeURIComponent(search)

          // Haetaan elokuvat elokuvan nimellä ja näyttelijän nimellä
          const conditions = await Promise.all([
            api(`/movies/search?q=${encodedSearch}${yearQuery}${pageQuery}`),
            api(`/movies/search?actor=${encodedSearch}${yearQuery}${pageQuery}`),
            api(`/movies/search?director=${encodedSearch}${yearQuery}${pageQuery}`),
            api(`/movies/search?genre=${encodedSearch}${yearQuery}${pageQuery}`)
          ])

        // Poistetaan mahdolliset päällekkäiset elokuvat ID:n perusteella
        const uniqueMovies = [
            ...new Map(conditions.flatMap(result => result.movies ?? []).map(movie => [movie.id, movie])).values()
        ]

        setMovies(uniqueMovies)
        // Sivuja on yhtä monta kuin pisimmässä neljästä hausta
        setTotalPages(Math.max(1, ...conditions.map(result => result.totalPages ?? 1)))
      } else {
        // Suoritetaan vain valitun hakutyypin mukainen haku
        const data = await api(`/movies/search?${params}`);
        setMovies(data.movies ?? []);
        setTotalPages(data.totalPages ?? 1);
      }

      setCurrentPage(page);

    } catch (error) { //Virhetilanteessa tulee tyhjä
        console.error('Elokuvien haku epäonnistui:', error)
        setMovies([])
        setTotalPages(1)
        setCurrentPage(1)
  }
}

  // Haetaan suosituimmat elokuvat sivun latautuessa
  useEffect(() => {
    fetchMovies();
    }, []);

  // Haetaan käyttäjän omat listat
  useEffect(() => {
    if (!user) {
    setUserLists([]);
    return;
    }

    async function fetchUserLists() {
      try {
        const data = await api('/lists');
        setUserLists(data.lists ?? []);
      } catch (error) {
        console.error('Listojen hakeminen epäonnistui:', error);
        setUserLists([]);
      }
    }

    fetchUserLists();
    }, [user]);

  // Haetaan käyttäjän ryhmien listat
  useEffect(() => {
    if (!user) {
        setGroupLists([]);
        return;
    }

    async function fetchGroupLists() {
        try {
            // Haetaan käyttäjän ryhmät
            const data = await api('/groups');

            // Haetaan vain niiden ryhmien listat, joissa käyttäjä on jäsen
            const lists = await Promise.all(
                data.groups
                    .filter(group => group.is_member)
                    .map(async (group) => {
                        const result = await api(`/groups/${group.id}/lists`);

                        return (result.lists ?? []).map(list => ({
                            ...list,
                            group_name: group.name
                        }));
                    })
            );

            setGroupLists(lists.flat());

        } catch (error) {
            console.error('Ryhmien listojen hakeminen epäonnistui:', error);
            setGroupLists([]);
        }
    }

    fetchGroupLists();
}, [user]);

    // Tallennetaan elokuva valittuun listaan
    async function saveMovieToList(movie, listId) {
      // Tyhjennetään vanhat ilmoitukset
      setSuccessMovieId(null);
      setAlreadyAddedMovieId(null);

      try {
        await api(`/lists/${listId}/movies`, {
          method: 'POST',
          body: JSON.stringify({
          movieId: movie.id,
          title: movie.title,
          posterPath: movie.poster_path,
          releaseDate: movie.release_date
          })
      });

      setSuccessMovieId(movie.id);

      } catch (error) {
        if (error.message === 'Elokuva on lisätty listalle.') {
          // Elokuva löytyy jo listalta
          setAlreadyAddedMovieId(movie.id);
        } else {
          console.error('Elokuvan lisääminen listalle epäonnistui:', error);
        }
      }
  }

return (
  <div className="search-container">
      <h2>Elokuvat</h2>
      <h5>Voit hakea elokuvia nimellä, näyttelijällä, ohjaajalla tai kategorialla</h5>

      {/* enter painikkeen toimivuus */}
      <form onSubmit={(e) => {
        e.preventDefault();
        searchMovies();
      }}>
        <input
          type="text"
          name="search"
          placeholder="Hae elokuvia"
          value={searchTerm}
          // Tallennetaan hakusana searchTerm tilaan
          onChange={(e) => setSearchTerm(e.target.value)}
        />

        {/* Hakutyyppi valikko */}
        <select
          value={selectedType}
          onChange={(e) => setSelectedType(e.target.value)}
        >
          <option value ="all">Kaikki hakutyypit</option>
          <option value="title">Elokuvan nimi</option>
          <option value="actor">Näyttelijä</option>
          <option value="director">Ohjaaja</option>
          <option value="genre">Kategoria</option>
        </select>

        {/* Vuosivalikko */}
        <select
          value={selectedYear}
          onChange={(e) => setSelectedYear(e.target.value)}
        >
          <option value="">Kaikki vuodet</option>

          {years.map((year) => (
            <option key={year} value ={year}>
              {year}
            </option>
          ))}
        </select>

          <button type="submit">Hae</button>
      </form>

          {/* Haetaan elokuvien tiedot movieCardista ja näytetään valikko listoille */}
          {movies.length === 0 ? (
            <p className="no-results">Ei haku tuloksia</p>
          ) : (
            <div className="movies-container">
              {movies.map((movie) => (
                <MovieCard
                key={movie.id}
                movie={movie}
                isLoggedIn={!!user}
                userId={user?.id}
                onSelectList={saveMovieToList}
                userLists={userLists}
                groupLists={groupLists}
                success={successMovieId === movie.id}
                alreadyAdded={alreadyAddedMovieId === movie.id}
                />
              ))}
            </div>
          )}

        {movies.length > 0 && (
          <div className="pages">

            <button
              onClick={() => {
                searchMovies(currentPage - 1)
                window.scrollTo({
                  top: 0,
                  behavior: 'smooth'
                })
              }}
              disabled={currentPage === 1}
            >
              Edellinen
            </button>

            <span>
              Sivu {currentPage} / {totalPages}
            </span>

            <button
              onClick={() => {
                searchMovies(currentPage + 1)
                window.scrollTo({
                  top: 0,
                  behavior: 'smooth'
                })
              }}
              disabled={currentPage === totalPages}
            >
              Seuraava
            </button>

          </div>
        )}

  </div>

  )
}
