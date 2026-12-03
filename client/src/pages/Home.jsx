import React from 'react'
import { useState, useEffect } from 'react'
import MovieCard from '../components/MovieCard'
import { api } from '../services/api' //api-funktion käyttämiseen
import './Home.css'

export default function Home() {
  //Tuodaan elokuvien tiedot, yksi kerrallaan
  const [searchTerm, setSearchTerm] = useState('')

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
  const [currentPage, setCurrentPage] = useState(1)
  const moviesPerPage = 20

  const indexOfLastMovie = currentPage * moviesPerPage
  const indexOfFirstMovie = indexOfLastMovie - moviesPerPage

  const currentMovies = movies.slice(indexOfFirstMovie, indexOfLastMovie)

  const totalPages = Math.ceil(movies.length / moviesPerPage)

  //Haetaan elokuvien tiedot Backendin kautta
  async function fetchMovies() {
    try {
    //Kutsutaan api-funktiota ja pyydetään tietoja. Api funktiolla kootaan toiminnalisuudet yhteen paikkaan ja tässä pyydetään tietoja frontendille backendiltä.
    const data = await api('/movies/popular');
    //Sijoitetaan tieto movies tilaan. (epäonnistuessa ??[] = Jos data.movies on null/undefined, asetetaan tilalle tyhjä taulukko [])
    setMovies(data.movies ?? [])
    }
    //Virhetilanteessa tulee tyhjä taulukko
    catch (error) {
      console.error('Elokuvien hakeminen epäonnistui:', error)
      setMovies([])
    }
  }

  //Hakusana toiminto backendin kautta
  async function searchMovies() {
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
        // Jos hakusana on tyhjä, haetaan pelkän vuoden perusteella
        if (!search) {
          const params = new URLSearchParams()
          params.set('year', year)

          const data = await api(`/movies/search?${params}`)
          setMovies(data.movies ?? [])
          setCurrentPage(1)
          return
        }

        // Haetaan elokuvat kaikilla neljällä hakutavalla
        const searchParams = new URLSearchParams()

        if (year) {
          searchParams.set('year', year)
        }

        const yearQuery = searchParams.toString()
        const encodedSearch = encodeURIComponent(search)

        // Haetaan elokuvat elokuvan nimellä ja näyttelijän nimellä
        const conditions = await Promise.all([
          api(`/movies/search?q=${encodedSearch}${yearQuery ? `&${yearQuery}` : ''}`),
          api(`/movies/search?actor=${encodedSearch}${yearQuery ? `&${yearQuery}` : ''}`),
          api(`/movies/search?director=${encodedSearch}${yearQuery ? `&${yearQuery}` : ''}`),
          api(`/movies/search?genre=${encodedSearch}${yearQuery ? `&${yearQuery}` : ''}`)
        ])

        // Poistetaan mahdolliset päällekkäiset elokuvat ID:n perusteella
        const uniqueMovies = [
            ...new Map(conditions.flatMap(result => result.movies ?? []).map(movie => [movie.id, movie])).values()
        ]

        setMovies(uniqueMovies)
        setCurrentPage(1)

    } catch (error) { //Virhetilanteessa tulee tyhjä
        console.error('Elokuvien haku epäonnistui:', error)
        setMovies([])
        setCurrentPage(1)
  }
}

  // Haetaan suosituimmat elokuvat sivun latautuessa
  useEffect(() => {
    fetchMovies();
    }, []); 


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

        <div className="movies-container">
        
          {/* Haetaan elokuvien tiedot */}  
          {currentMovies.map((movie) => (  
            <MovieCard key={movie.id} 
            movie={movie} />
          ))}

        </div>

        <div className="pages">

          <button
            onClick={() => {
              setCurrentPage(currentPage - 1)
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
              setCurrentPage(currentPage + 1)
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

    </div>

  )
}
