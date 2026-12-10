import React from 'react'
import { useState, useEffect } from 'react'
import { api } from '../services/api' //api-funktion käyttämiseen
import { useAuth } from '../context/AuthProvider' //Kirjautumissivun tarkistukseen
import NewList from '../components/NewList'
import { useNavigate } from 'react-router-dom'
import './List.css'

export default function MyList() {
    //Tilamuuttuja listahakuun
    const [lists, setLists] = useState([]);

    //Haetaan tietoja
    const [searchTerm, setSearchTerm] = useState('');
    
    //Listojen elokuvat
    const [listMovies, setListMovies] = useState({});

    //Näytettävät listat
    const [filteredLists, setFilteredLists] = useState([])

    const [activeTab, setActiveTab] = useState('public')
    
    const navigate = useNavigate();

    //Tarkistetaan kirjautuminen
    const { user } = useAuth();

    // Haetaan listat ja niiden elokuvat
    async function fetchLists() {
        try {
            const data = await api('/lists')
            const userLists = data.lists ?? []

            setLists(userLists)
            setFilteredLists(userLists)

            // Haetaan jokaisen listan elokuvat
            const movieResults = await Promise.all(
            userLists.map(async (list) => {
                
                const movieData = await api(`/lists/${list.id}/movies`);

                return [list.id, movieData.movies ?? []]
                })
            )

            setListMovies(Object.fromEntries(movieResults))

        } catch (error) {
            console.error('Listojen haku epäonnistui:', error)
        }
    }

    useEffect(() => {
        fetchLists()
    }, [])

    //Suodatetaan listat hakusanan perusteella
    function handleSearch(event) {
        event.preventDefault()

        const results = lists.filter((list) =>
            list.name.toLowerCase().includes(searchTerm.toLowerCase())
        )
        
        setLists(results)
    }

    //Aakkosjärjestykseen
    const publicLists = filteredLists
        .filter((list) => list.visibility === 'public')
        .sort((a, b) => a.name.localeCompare(b.name, 'fi', { sensitivity: 'base'}))

    const privateLists = filteredLists
        .filter((list) => list.visibility === 'private')    
        .sort((a, b) => a.name.localeCompare(b.name, 'fi', { sensitivity: 'base'}))


    async function deleteList(id){
        //Varmistusviesti listan poistamisesta
        const confirmed = window.confirm(
            'Haluatko varmasti poistaa tämän listan?'
        );

        if (!confirmed) {
            return;
        }

        try {
            await api(`/lists/${id}`, {
            method:'DELETE'
            });
           
            // Päivitetään näkymä ilman sivun uudelleenlatausta
            setLists(lists.filter(list => list.id !== id));

        } catch (error) {
            console.error('Listan poistaminen onnistui', error);
            alert(error.message)
        }
    }

    //Elokuvan poistaminen listalta
    async function removeMovieList(listId, movieId) {
        try {
            await api(`/lists/${listId}/movies/${movieId}`, {
                method: 'DELETE'
            });

            // Haetaan listan nykyiset elokuvat
            const currentMovies = listMovies[listId] || [];

            //Päivitetään näkymä poiston jälkeen
            const updatedMovies = listMovies[listId].filter(
            movie => movie.id !== movieId
            );

            setListMovies({
                ...listMovies,
                [listId]: updatedMovies
            });

        } catch (error) {
            console.error('Elokuvan poistaminen listalta epäonnistui:', error);
            alert(error.message);
        }
    }
    
    // Listan jakolinkin kopiointi
    const shareList = async (listId) => {
        // Muodostetaan linkki, johon lisätään listan ID
        const link= `${window.location.origin}/jaettu/${listId}`;

        // Kopioidaan muodostettu linkki leikepöydälle
        try {
            await navigator.clipboard.writeText(link);
            alert('Jakolinkki kopioitu!');
        } catch (error) {
            alert('Jakolinkin kopiointi epäonnistui.');
        }
    };

return (
    <div>
        <div className="lists-container"> 
        <h1>Listat</h1>
    
            {/* enter painikkeen toimivuus */}
            <form onSubmit={(e) => {
                e.preventDefault();
                handleSearch(e);
            }}>
                <input
                    type="text"
                    name="search"
                    placeholder="Hae listoja"

                    value={searchTerm}
                    // Tallennetaan hakusana searchTerm tilaan
                    onChange={(e) => setSearchTerm(e.target.value)}/> 

                    <button type="submit">Hae</button>
            </form>
        </div>

        <div className= "list-columns">

            {/* Julkiset listat */}
            <div className={`list-columns public-column ${activeTab === 'public' ? 'tab-active' : ''}`}>
                <h3>Julkiset listat</h3>

            {publicLists.length === 0 ? (
                <p className="no-results">Ei julkisia listoja.</p>
            ) : (
                publicLists.map((list)=> (
                    <div 
                    onClick={() => navigate(`/jaettu/${list.id}`)}
                    key={list.id} className="oneList-container">

                    <h3>{list.name}</h3>
                    
                    <p>Julkinen lista</p>

                    <h6>Kuvaus</h6>
                    <p>{list.description}</p>

                    <h6>Listan elokuvat</h6>

                    {/* Näytetään elokuvat */}
                    <div>
                        {(listMovies[list.id] ?? []).length === 0 ? (
                            <p>Listalla ei ole vielä elokuvia.</p>
                        ) : (
                            listMovies[list.id].map(movie => (
                                <p
                                    key={movie.id}
                                    onClick={() => navigate(`/movies/${movie.id}`)}>
                                    {movie.title}

                                    <button 
                                        type="button"
                                        onClick={(movies) => {
                                        movies.preventDefault();
                                        movies.stopPropagation();
                                        removeMovieList(list.id, movie.id);
                                    }}>
                                        Poista
                                    </button>
                                </p>
                            ))
                        )}
                    </div>

                    <div className='buttons'>
                        <button onClick={() => shareList(list.id)}>
                            Jaa lista
                        </button>
                        
                        <button onClick={() => deleteList(list.id)}>
                            Poista lista
                        </button>
                    </div>
                </div>
            ))
        )}
    </div>
    

    {/* Yksityiset listat */}
    <div className={`list-columns private-column ${activeTab === 'private' ? 'tab-active' : ''}`}>
        <h3>Yksityiset listat</h3>

        

        {privateLists.length === 0 ? (
            <p className="no-results">Ei listoja</p>
        ) : (
            privateLists.map((list) => (
                <div 
                    key={list.id}className="oneList-container">
                   
                    <h3>{list.name}</h3>
                    <p>Yksityinen lista</p>

                    <h6>Kuvaus</h6>
                    <p>{list.description}</p>

                    <h6>Listan elokuvat</h6>

                        {(listMovies[list.id] ?? []).length === 0 ? (
                            <p>Listalla ei ole vielä elokuvia.</p>
                        ) : (
                            listMovies[list.id].map(movie => (
                                <p
                                    key={movie.id}
                                    onClick={() => navigate(`/movies/${movie.id}`)}>
                                    {movie.title}

                                    <button 
                                        type="button"
                                        onClick={(movies) => {
                                        movies.preventDefault();
                                        movies.stopPropagation();
                                        removeMovieList(list.id, movie.id);
                                    }}>
                                        Poista
                                    </button>
                                    
                                </p>
                            ))
                        )}

                        <div className="buttons">
                            <button onClick={() => shareList(list.id)}>
                                Jaa lista
                            </button>
                            
                            <button onClick={() => deleteList(list.id)}>
                                Poista lista
                            </button>
                        </div>

                    </div>
                ))
            )}
            </div>

    </div>
        <NewList onListCreated={fetchLists}/>
    </div> 
  )
}
