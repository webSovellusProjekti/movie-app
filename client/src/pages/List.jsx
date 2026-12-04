import React from 'react'
import { useState, useEffect } from 'react'
import MovieCard from '../components/MovieCard'
import MyList from '../components/MyList'
import { api } from '../services/api' //api-funktion käyttämiseen
import { useAuth } from '../context/AuthProvider' //Kirjautumissivun tarkistukseen
import { useNavigate } from 'react-router-dom'
import NewList from '../components/NewList'
import './List.css'

export default function List() {

    //Tuodaan elokuvien tiedot, yksi kerrallaan
    const [searchTerm, setSearchTerm] = useState('')
    
    //Tyhjä hakurivi
    const [movies, setMovies] = useState([])

    //näyttelijähaku
    const [searchType, setSearchType] = useState('q')

    //Tarkisteaan tilamuuttujan arvo ja vaihdetaan se päinvastaiseksi
    const [showMovies, setShowMovies] = useState(false);

    //Tarkistetaan kirjautuminen
    const { user } = useAuth();

    // Käyttäjän omat listat
    const [userLists, setUserLists] = useState([])
    
    // Valittava elokuva
    const [showListSelection, setShowListSelection] = useState(false)

    // Listavalinnan näyttäminen
    const [movieToAdd, setMovieToAdd] = useState(null)

    const navigate = useNavigate();

    //Haetaan elokuvien tiedot Backendin kautta
    async function fetchMovies() {
        try {
        //Kutsutaan api-funktiota ja pyydetään tietoja. Api funktiolla kootaan toiminnalisuudet yhteen paikkaan ja tässä pyydetään tietoja frontendille backendiltä.
        const data = await api('/movies/popular');
        //Sijoitetaan tieto movies tilaan. (epäonnistuessa ??[] = Jos data.movies on null/undefined, asetetaan tilalle tyhjä taulukko [])
            setMovies(data.movies ?? [])
        }
        //Virhetilanteessa tulee tyhjä taulukko
        catch {
          setMovies([])
        }
      }
    //Hakusana toiminto backendin kautta
    async function searchMovies() {
        //Katsotaan onko hakukenttä tyhjä/välilyöntejä
        if (!searchTerm.trim()) {
            //Jos hakusanaa ei ole niin tulee suositut elokuvat näkyviin
            setMovies([])
            //laitetaan sivunumerointi
            return
        }
        try {      
            const search = encodeURIComponent(searchTerm.trim())

            // Haetaan elokuvat elokuvan nimellä ja näyttelijän nimellä
            const [titleData, actorData] = await Promise.all([
                api(`/movies/search?q=${search}`),
                api(`/movies/search?actor=${search}`)
            ])
        
            // Yhdistetään molempien hakujen tulokset
            const combinedMovies = [
                ...(titleData.movies ?? []),
                ...(actorData.movies ?? [])
            ]

            // Poistetaan mahdolliset päällekkäiset elokuvat ID:n perusteella
            const uniqueMovies = [
                ...new Map(combinedMovies.map(movie => [movie.id, movie])).values()
            ]

            setMovies(uniqueMovies)

        } catch (error) { //Virhetilanteessa tulee tyhjä
            console.error('Elokuvien haku epäonnistui:', error)
        }
    } 

    //Vaihdetaan elokuvien lisätietojen näyttäminen on/off
    async function toggleMovies(){
        if(showMovies===false){
        setShowMovies(true)
        }
        else {
        setShowMovies(false)
        }
    }
    
    // Avataan listavalinta
    async function openListSelection(movie) {
        try {
            const data = await api('/lists')

            console.log('Haetut listat:', data.lists)

            setUserLists(data.lists ?? [])
            setMovieToAdd(movie)
            setShowListSelection(true)

        } catch (error) {
            console.error('Listojen haku epäonnistui:', error)
        }
    }

    // Tallennetaan elokuva valittuun listaan
    async function saveMovieToList(listId) {
        try {
            await api(`/lists/${listId}/movies`, {
                method: 'POST',
                body: JSON.stringify({
                movieId: movieToAdd.id,
                title: movieToAdd.title,
                posterPath: movieToAdd.poster_path,
                releaseDate: movieToAdd.release_date
                })
            })

            setShowListSelection(false)
            setMovieToAdd(null)

            console.log('Elokuva lisätty listalle!')
        } catch (error) {
            console.error('Elokuvan lisääminen epäonnistui:', error)
        }
    }


  return (
    <div>
        <MyList/>
        <div className = "MovieSearch-container">
        {/* enter painikkeen toimivuus */}
        <h3>Hae elokuvia</h3>
        <form onSubmit={(e) => {
            e.preventDefault();
            searchMovies();
        }}>
            <input
            type="text"
            name="search"
            placeholder="Hae elokuvia"

            // Tallennetaan hakusana searchTerm tilaan
            onChange={(e) => setSearchTerm(e.target.value)}/> 

            <button type="submit">Hae</button>
        </form>
        {showListSelection && movieToAdd && (
        <div>
            <h3>Lisää elokuva listalle:</h3> 
            <p> {movieToAdd.title}</p>

            {userLists.map((list) => (
                <button 
                    key={list.id} 
                    type="button"
                    onClick={() => saveMovieToList(list.id)}
                    >
                    {list.name}
                </button>
            ))}
        
            <button
                type="button"
                onClick={() => setShowListSelection(false)}
        >
                Peruuta
            </button>
        </div>
    )}    
        <div className="movies-container">
              
            {/* Haetaan elokuvien tiedot */}  
            {movies.map((movie) => (  
                <MovieCard 
                key={movie.id} 
                movie={movie}
                onAdd={openListSelection}
                isLoggedIn={!!user}
                />
            ))}
      
        </div>
    </div>
    <NewList/>

    </div>
    
  )
}
