import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../services/api';
import MovieCard from '../components/MovieCard'
import { useNavigate } from 'react-router-dom'


// Jaetun listan näyttäminen
export default function SharedList() {
  // Haetaan listan ID osoitteesta
  const { id } = useParams();

  // Tallennetaan listan tiedot
  const [list, setList] = useState(null);
  const [movies, setMovies] = useState([]);
  const [error, setError] = useState('');

  const navigate = useNavigate();

  // Haetaan jaetun listan tiedot backendistä
  useEffect(() => {
    const fetchSharedList = async () => {
      try {
        const data = await api(`/lists/jaettu/${id}`);

        setList(data.list);
        setMovies(data.movies);

      } catch (error) {
        console.error('Jaetun listan haku epäonnistui:', error);
        setError('Jaetun listan hakeminen epäonnistui.');
      }
    };

    fetchSharedList();
  }, [id]);

  // Näytetään virheilmoitus
  if (error) {
    return <p>{error}</p>;
  }

  // Odotetaan listan latautumista
  if (!list) {
    return <p>Ladataan listaa...</p>;
  }

  return (
    <div>
      <h2>{list.name}</h2>

      <h3>Listan elokuvat</h3>

      <div>
        {movies.map((movie) => (
          <div 
            key={movie.id}
            onClick={() => navigate(`/movies/${movie.id}`)}>
            <p>{movie.title}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

