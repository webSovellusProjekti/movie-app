import React from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useEffect, useState } from 'react';
import { api } from '../services/api'; //api-funktion käyttämiseen
import { useAuth } from '../context/AuthProvider'
import Review from '../components/Review'
import './MovieInfo.css'

export default function MovieInfo() {

    const navigate = useNavigate();

    const {user} = useAuth();

    //Saadaan id tunniste Url:osoitteesta
    const { id } = useParams();

    //Haetaan tiedot ja tallennetaan tiedot
    const [movie, setMovie] = useState(null);

    //Haetaan näyttelijöiden tiedot
    const [actors, setActors] = useState([]);

    // Haetaan ohjaajien tiedot
    const [directors, setDirectors] = useState([]);
    
    useEffect(() => {

        async function fetchMovie(){
            //Kutsutaan api-funktiota ja pyydetään tietoja backendiltä
            const data = await api(`/movies/${id}`);
            //Sijoitetaan tieto movies tilaan.
            setMovie(data.movie);

            //tallennetaan tietoihin elokuvan henkilötiedot ja näyttelijät ja jos ei löydy niin tyhjä taulukko
            setActors(data.movie.credits.cast ?? []);

            //etsitään ohjaaja elokuvan henkilöstötiedoista
            const directorInfo = data.movie.credits.crew?.filter(
                (person) => person.job === 'Director'
            );

            setDirectors(directorInfo ?? []);
        } 
        //Käynnistetään haku, kun sivu latautuu
        fetchMovie();

    }, [id]);

    //Jos funktio toimi niin tulee seuraava teksti
    if (!movie) {
        return <p>Ladataan elokuvan tietoja...</p>;
    }
    
  return (
    <div className="movie-info-page">

            {/* Elokuvan tiedot */}
            <div className="movie-info-top">

                {/* Juliste */}
                <div className="movie-poster">
                    <img
                        src={`https://image.tmdb.org/t/p/w500${movie.poster_path}`}
                        alt={movie.title}
                    />
                </div>

                {/* Kuvaus ja muut tiedot */}
                <div className="movie-info-content">

                    <h2>{movie.title}</h2>

                    <p className="movie-year">
                        {movie.release_date?.substring(0, 4)}
                    </p>

                    <h4>Elokuvan kuvaus</h4>
                    <p>{movie.overview || 'Kuvausta ei ole saatavilla.'}</p>

                    <div className="movie-cast">
                        <h4>Näyttelijät</h4>

                        <ul>
                            {actors.slice(0, 10).map((actor) => (
                                <li key={actor.id}>
                                    {actor.name} – {actor.character}
                                </li>
                            ))}
                        </ul>

                        <h4>Ohjaaja</h4>
                        
                        {directors.length > 0 ? (
                            <ul>
                                {directors.map((director) => (
                                    <li key={director.id}>
                                        {director.name}
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p>Ohjaajaa ei ole saatavilla.</p>
                        )    
                        }
                    </div>

                </div>
            </div>
            
            <div className="movie-reviews">
                <Review movieId={id} />
            </div>
                
            <div className="movie-info-footer">
                <button
                    type="button"
                    className="back-button"
                    onClick={() => navigate(-1)}
                >
                    Takaisin
                </button>
            </div>

        </div>
  )
}
