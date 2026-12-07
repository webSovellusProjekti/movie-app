import React from 'react'
import { useState, useEffect } from 'react'
import MovieCard from '../components/MovieCard'
import MyList from '../components/MyList'
import { api } from '../services/api' //api-funktion käyttämiseen
import { useAuth } from '../context/AuthProvider' //Kirjautumissivun tarkistukseen
import NewList from '../components/NewList'
import './List.css'

export default function List() {

    //Tuodaan elokuvien tiedot, yksi kerrallaan
    const [searchTerm, setSearchTerm] = useState('')
    
    //Tyhjä hakurivi
    const [movies, setMovies] = useState([])

    // Käyttäjän omat listat
    const [userLists, setUserLists] = useState([])

    //Tarkisteaan tilamuuttujan arvo ja vaihdetaan se päinvastaiseksi
    const [showMovies, setShowMovies] = useState(false);

    //Tarkistetaan kirjautuminen
    const { user } = useAuth();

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

    // Tallennetaan elokuva valittuun listaan
    async function saveMovieToList(movie, listId) {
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

            console.log('Elokuva lisätty listalle!');
        } catch (error) {
            console.error('Elokuvan lisääminen listalle epäonnistui:', error);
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

    </div>    
        <div className="list-container">
              
            {/* Haetaan elokuvien tiedot */}  
            {movies.map((movie) => (  
                <MovieCard 
                key={movie.id} 
                movie={movie}
                isLoggedIn={!!user}
                onSelectList={saveMovieToList}
                groupLists={userLists}
                isLink={false}
                />
            ))}
      
        </div>
    </div>
    <NewList/>

    </div>
    
  )
}
