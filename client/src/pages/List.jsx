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
    
    //Listojen elokuvat
    const [listMovies, setListMovies] = useState({})

    const navigate = useNavigate();

    //Tarkistetaan kirjautuminen
    const { user } = useAuth();

    // Ryhmän listat
    const [groupLists, setGroupLists] = useState([]);

    // Haetaan listat ja niiden elokuvat
    useEffect(() => {
        async function fetchLists() {
            try {
                const data = await api('/lists')
                const userLists = data.lists ?? []

                setLists(userLists)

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

        fetchLists()
    }, [])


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


// RyhmäListan jakolinkin kopiointi
const groupList = async (groupId) => {
    // Muodostetaan linkki, johon lisätään ryhmän ID
    const link= `${window.location.origin}/jaettu/${groupId}`;

    // Kopioidaan muodostettu linkki leikepöydälle
    try {
        await navigator.clipboard.writeText(link);
        alert('Jakolinkki kopioitu!');
    } catch (error) {
        alert('Jakolinkin kopiointi epäonnistui.');
    }
};
    if (!groups) {
        return <p>Ladataan ryhmän tietoja...</p>;
    }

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

        // Haetaan liittymispyynnöt vain yksityisen ryhmän ylläpitäjälle
        if (
            data.group.visibility === 'private' &&
            data.group.members?.some(
                member => member.id === user?.id && member.role === 'admin'
            )
        ) {
            const requestData = await api(`/groups/${id}/requests`);
            setJoinRequests(requestData.requests ?? []);
        } else {
            setJoinRequests([]);
        }
        
        } catch (error) {
            console.error('Ryhmän tietojen haku epäonnistui:', error);
        }
    }
    //Käynnistetään haku, kun sivu latautuu
    GroupsInfo();
 
 }, [id]);


return (
    <div className="lists-container">  

        <div className= "list-columns">

            {/* Julkiset listat */}
            <div className="list-section">
                <h3>Julkiset listat</h3>

            {lists.filter(list => list.visibility === 'public').length === 0 ? (
                <p>Ei julkisia listoja.</p>
            ) : (
                lists
                    .filter(list => list.visibility === 'public')
                    .map(list => (
                    <div key={list.id} className="oneList-container">

                    <h3>{list.name}</h3>
                    
                    <button onClick={() => shareList(list.id)}>
                        Jaa lista
                    </button>
                    
                    <p>Julkinen lista</p>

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
                                </p>
                            ))
                        )}
                    </div>

                    <button onClick={() => deleteList(list.id)}>
                        Poista lista
                    </button>

                </div>
            ))
        )}
    </div>
    

    {/* Yksityiset listat */}
    <div className="list-section">
        <h3>Yksityiset listat</h3>

        {lists.filter(list => list.visibility === 'private').length === 0 ? (
            <p>Ei yksityisiä listoja.</p>
        ) : (
            lists
                .filter(list => list.visibility === 'private')
                .map(list => (
                    <div key={list.id} className="oneList-container">

                        <h3>{list.name}</h3>

                        <button onClick={() => shareList(list.id)}>
                            Jaa lista
                        </button>

                        <p>Yksityinen lista</p>

                        <h6>Listan elokuvat</h6>

                        {(listMovies[list.id] ?? []).length === 0 ? (
                            <p>Listalla ei ole vielä elokuvia.</p>
                        ) : (
                            listMovies[list.id].map(movie => (
                                <p
                                    key={movie.id}
                                    onClick={() => navigate(`/movies/${movie.id}`)}
                                >
                                    {movie.title}
                                    
                                </p>
                            ))
                        )}

                        <button onClick={() => deleteList(list.id)}>
                            Poista lista
                        </button>

                    </div>
                ))
            )}
            </div>

    </div>
        <NewList/>
    </div> 
  )
}
