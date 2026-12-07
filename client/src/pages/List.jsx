import React from 'react'
import { useState, useEffect } from 'react'
import MovieCard from '../components/MovieCard'
import MyList from '../components/MyList'
import { api } from '../services/api' //api-funktion käyttämiseen
import { useAuth } from '../context/AuthProvider' //Kirjautumissivun tarkistukseen
import NewList from '../components/NewList'
import './List.css'

export default function List() {

    // Käyttäjän omat listat
    const [userLists, setUserLists] = useState([])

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

return (
    <div> 
        <MyList/>
        <NewList/>
    </div>
    
  )
}
