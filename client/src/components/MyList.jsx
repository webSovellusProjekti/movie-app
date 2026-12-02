import React from 'react'
import { useAuth } from '../context/AuthProvider' //Kirjautumissivun tarkistukseen
import MovieCard from '../components/MovieCard'
import { api } from '../services/api'
import { useState, useEffect } from 'react'

export default function MyList() {
    //Tilamuuttuja listaan
    const [lists, setLists] = useState([]);

    //Listan kuvaukseen
    const [description, setDescription] = useState('')
    
    //Virheilmoitus
    const [error, setError]= useState("");
    
    //Onnistuminen
    const [success, setSuccess]= useState("");

    

    //Näytetään listat
    useEffect(() => {
        async function fetchLists() {
            try {
                const data = await api('/lists')
                setLists(data.lists ?? [])
            } catch (error) {
                console.error('Listojen haku epäonnistui:', error)
            }
        }

        fetchLists()
    }, [])


  return (
    <div>
        <h3>Lista</h3>

        {lists.length === 0 ? (
            <p>Et ole vielä luonut listoja.</p>
        ) : (
            lists.map((list) => (
                <div key={list.id}>
                    <h3>{list.name}</h3>
                </div>
            ))
        )}
    </div>
  )
}
