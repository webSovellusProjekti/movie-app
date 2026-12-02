import React from 'react'
import { useAuth } from '../context/AuthProvider' //Kirjautumissivun tarkistukseen
import MovieCard from '../components/MovieCard'
import { api } from '../services/api'
import { useState, useEffect } from 'react'
import NewList from '../components/NewList'

export default function MyList() {
    //Tilamuuttuja listahakuun
    const [lists, setLists] = useState([]);

    //Haetaan tietoja
    const [searchTerm, setSearchTerm] = useState('');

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

    const deleteList = async () => {
        try {
            await api(`/lists/${id}`,{
                method:'DELETE'
            });
           
            // Päivitetään näkymä ilman sivun uudelleenlatausta
            setLists(lists.filter(list => list.id !== id));

        } catch (error) {
            console.error('Listan poistaminen onnistui', error);
            alert(error.message)
        }
    } 


  return (
    <div>
        <h3>Listat</h3>

        {lists.length === 0 ? (
            <p>Et ole vielä luonut listoja.</p>
        ) : (
            lists.map((list) => (
                <div 
                    key={list.id}>
                    <h3>{list.name}</h3>
                    <p>{list.visibility== 'public' ? 'Julkinen ryhmä' : 'Yksityinen ryhmä'}</p>
                    
                    <button onClick={() => deleteList(list.id)}>
                        Poista lista
                    </button>
                </div>
            ))
        )}
    </div>
  )
}
