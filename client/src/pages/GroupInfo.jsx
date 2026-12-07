import React from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useState, useEffect } from 'react';
import { api } from '../services/api';
import './GroupInfo.css'
import MovieCard from '../components/MovieCard';

export default function GroupInfo() {
    
    const { id } = useParams();

    const [groups, setGroups] = useState(null);

    // Ryhmän listat
    const [groupLists, setGroupLists] = useState([]);

    // Uuden ryhmälistan nimi
    const [newListName, setNewListName] = useState("");

    // Ilmoitus listan luomisesta
    const [listMessage, setListMessage] = useState("");

    // Elokuvahaku
    const [searchTerm, setSearchTerm] = useState("");

    // Hakutulokset
    const [searchResults, setSearchResults] = useState([]);

    // Haun ilmoitukset
    const [searchMessage, setSearchMessage] = useState("");

    // Elokuvan lisäämisen ilmoitus
    const [movieMessage, setMovieMessage] = useState("");

    const navigate = useNavigate();

    useEffect(() => {
 
        async function GroupsInfo(){
            try {
             //Kutsutaan api-funktiota ja pyydetään tietoja backendiltä
             const data = await api(`/groups/${id}`);
             //Sijoitetaan tieto group tilaan.
             setGroups(data.group);

             // Haetaan ryhmän listat liittymisen jälkeen
             if (data.group.is_member) {
                const listData = await api(`/groups/${id}/lists`);
                setGroupLists(listData.lists ?? []);
             } else {
                setGroupLists([]);
             }
        
            } catch (error) {
                console.error('Ryhmän tietojen haku epäonnistui:', error);
            }
        }
         //Käynnistetään haku, kun sivu latautuu
        GroupsInfo();
 
    }, [id]);

    if (!groups) {
        return <p>Ladataan ryhmän tietoja...</p>;
    }

    // Uuden ryhmälistan luominen
const CreateGroupList = async (event) => {
    event.preventDefault();

    if (!newListName.trim()) {
        setListMessage('Anna listalle nimi.');
        return;
    }

    try {
        await api(`/groups/${id}/lists`, {
            method: 'POST',
            body: JSON.stringify({
                name: newListName.trim()
            })
        });

        // Haetaan päivitetty lista ryhmän listoista
        const data = await api(`/groups/${id}/lists`);
        setGroupLists(data.lists ?? []);

        // Tyhjennetään lomake ja ilmoitus
        setNewListName('');
        setListMessage('Lista luotiin onnistuneesti!');

    } catch (error) {
        console.error('Ryhmän listan luominen epäonnistui:', error);
        setListMessage(error.message);
    }
};

// Ryhmään liittyminen
const JoinGroup = async () => {
    try {
        await api(`/groups/${id}/join`, {
        method: 'POST'
        });

        // Päivitetään ryhmän tiedot
        const data = await api(`/groups/${id}`);
        setGroups(data.group);

        // Haetaan ryhmän listat
        const listData = await api(`/groups/${id}/lists`);
        setGroupLists(listData.lists ?? []);

    } catch (error) {
    console.error('Ryhmään liittyminen epäonnistui:', error);
    alert(error.message);
    }
};

// Ryhmästä poistuminen
const LeaveGroup = async () => {
    try {
        await api(`/groups/${id}/leave`, {
        method: 'DELETE'
        });

    // Palataan ryhmien listaukseen
    navigate('/ryhmat');

    } catch (error) {
    console.error('Ryhmän poistuminen epäonnistui:', error);
    alert(error.message);
    }
};

// Elokuvien hakeminen
const searchMovies = async () => {
    if (!searchTerm.trim()) {
        setSearchMessage('Kirjoita hakusana.');
        setSearchResults([]);
        return;
    }

    try {
        const data = await api(`/movies/search?q=${encodeURIComponent(searchTerm)}`);
        setSearchResults(data.movies ?? []);
        setSearchMessage('');
    } catch (error) {
        console.error('Elokuvien haku epäonnistui:', error);
        setSearchResults([]);
        setSearchMessage('Elokuvien haku epäonnistui.');
    }
};

// Elokuvan lisääminen valittuun ryhmälistaan
const saveMovieToList = async (movie, listId) => {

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

        setMovieMessage('Elokuva lisättiin listalle!');

    } catch (error) {
        console.error('Elokuvan lisääminen listalle epäonnistui:', error);
        setMovieMessage(error.message);
    }
};
   
return (
    <div>
        <div className="group-page">

        <div className= "group-container">
        <h3>{groups.name}</h3>
        <p>
            {/* Näytetään julkisuus ja jäsenet */}
            {groups.visibility === 'public' ? 'Julkinen ryhmä' : 'Yksityinen ryhmä'}
            {' · '}
            {groups.member_count} jäsentä
        </p>
        <label>Kuvaus</label>
        <p>{groups.description}</p>

        <button onClick={JoinGroup}>
            Liity ryhmään
        </button>

        <button onClick={LeaveGroup}>
            Poistu ryhmästä
        </button>

        <button onClick={() => navigate('/ryhmat')}>
            Takaisin 
        </button>

        </div>

        <div className= "list-container">
            <h3>Ryhmän listat</h3>

            {groups.is_member && (
                <form onSubmit={CreateGroupList}>
                    <input
                        type="text"
                        value={newListName}
                        onChange={(e) => setNewListName(e.target.value)}
                        placeholder="Uuden listan nimi"
                        maxLength={100}
                    />

                    <button type="submit">Luo lista</button>
                </form>
            )}

            {listMessage && <p>{listMessage}</p>}

            {groups.is_member ? (
                groupLists.length > 0 ? (
                    groupLists.map((list) => (
                        <div key ={list.id} className = "group-list">
                            <h4>{list.name}</h4>
                        </div>
                    ))
                ) : (
                    <p>Ryhmällä ei ole vielä listoja.</p>
                )
            ) : (
                <p>Liity ryhmään nähdäksesi sen listat.</p>
            )}
            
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
                onChange={(e) => setSearchTerm(e.target.value)}/> 

                <button type="submit">Hae</button>
            </form>

            {searchMessage && <p>{searchMessage}</p>}

            {movieMessage && <p>{movieMessage}</p>}

            {/* Hakutulokset */}
            <div className='group-search-results'>
                {searchResults.map((movie) => (
                    <MovieCard
                        key={movie.id}
                        movie={movie}
                        isLink={false}
                        isLoggedIn={groups.is_member}
                        groupLists={groupLists}
                        onSelectList={saveMovieToList}
                    />
                ))}
            </div>

        </div>
        </div>   

    </div>
  )
}
