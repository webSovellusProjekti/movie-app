import React from 'react'
import { useState } from 'react'
import { api } from '../services/api' //api-funktion käyttämiseen
// import './NewList.css'

export default function NewList({ onListCreated }) {

    //nimeen
    const [name, setName] = useState('')
    
    //Asetetaan julkiseksi automaattisesti
    const [visibility, setVisibility] = useState('public')
    
    //Virheilmoitus
    const [error, setError]= useState("");
    
    //Onnistuminen
    const [success, setSuccess]= useState("");

    const newList = async (event) => {
        event.preventDefault();
    
        try {
            //Lähetetään pyyntö backendille
            await api ('/lists', {
                method: 'POST', //Luodaan uusi lista
                body: JSON.stringify ({ //Muuttaa listan tiedot json muotoon.
                name: name,
                visibility: visibility,
                })
            });
    
            setSuccess('Lista luotu onnistuneesti!')
            setError('')
            setName('')    

            // Päivitetään lista
            await onListCreated()

        //Tyhjennetään lomake
        } catch (error){
            setError('Listan luominen epäonnistui.')
            setSuccess('')
        }
    };

    return (
    <div>
        <div className="Greate-container">
        <h3>Uusi lista</h3>

        <form onSubmit={newList}>

        <p>Listan nimi</p>
        <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nimi..."
            rows={1}
            maxLength={100}  
        />

        <div className ="visbility-container">
        <p>Valitse</p>

        {/* Painikkeet julkisuudesta */}
        <button type= "button" 
        className={visibility === 'public' ? 'visibility-button selected' : 'visibility-button'}
        onClick = {() => setVisibility('public')}>
            Julkinen
        </button>

        <button type= "button"
        className={visibility === 'private' ? 'visibility-button selected' : 'visibility-button'}
        onClick = {() => setVisibility('private')}>
            Yksityinen
        </button>

        </div>
        <button type= "submit">
            Tallenna
        </button>

        {/* käyttäjälle info tallentumisesta */}
        {error && <p>{error}</p>}
        {success && <p>{success}</p>}  

        </form>

        </div>
    </div>
  )
}
