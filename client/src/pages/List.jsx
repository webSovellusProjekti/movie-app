import React from 'react'
import { useState, useEffect } from 'react'
import MovieCard from '../components/MovieCard'
import MyList from '../components/MyList'
import { api } from '../services/api' //api-funktion käyttämiseen
import { useAuth } from '../context/AuthProvider' //Kirjautumissivun tarkistukseen
import { useNavigate } from 'react-router-dom'


export default function List() {

    //Tuodaan elokuvien tiedot, yksi kerrallaan
    const [searchTerm, setSearchTerm] = useState('')
    
    //Tyhjä hakurivi
    const [movies, setMovies] = useState([])

    //näyttelijähaku
    const [searchType, setSearchType] = useState('q')

    //Tarkisteaan tilamuuttujan arvo ja vaihdetaan se päinvastaiseksi
    const [showMovies, setShowMovies] = useState(false);

    //Valitut elokuvat tallentuu
    const [selectedMovies,setSelectedMovies] = useState([]);

    //Tarkistetaan kirjautuminen
    const { user } = useAuth();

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

    //Elokuvan lisääminen valittuihin
    async function addMovies(movie){
        // Tarkistetaan, onko elokuva jo listalla
        const alreadyAdded = selectedMovies.some(
            item => item.id === movie.id
        )

        // Jos elokuva löytyy jo, ei lisätä uudelleen
        if (alreadyAdded) {
            return
        }

        // Lisätään uusi elokuva listalle
        setSelectedMovies([...selectedMovies, movie])
        console.log("Lisäys onnistui")
    }

//Tallennetaan tiedot movies tilaan
//   useEffect(() => {
//     fetchMovies();
//     }, []); 

    

  return (
    <div>

        {/* enter painikkeen toimivuus */}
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
              
        <div className="movies-container">
              
            {/* Haetaan elokuvien tiedot */}  
            {movies.map((movie) => (  
                <MovieCard 
                key={movie.id} 
                movie={movie}
                onAdd={addMovies}
                isLoggedIn={!!user}
                />
            ))}
      
        </div>

    <MyList/>

    </div>
    
  )
}
