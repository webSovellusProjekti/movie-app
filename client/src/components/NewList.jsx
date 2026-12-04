import React from 'react'
import { useState } from 'react'
import { api } from '../services/api' //api-funktion käyttämiseen
// import './NewList.css'

export default function NewList() {

    //nimeen
    const [name, setName] = useState('')
    
    //Kuvaukseen
    const [type, setType] = useState('')
    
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
                type:'text',
                visibility: visibility,
                })
            });
    
            setSuccess('Lista luotu onnistuneesti!')
            setError('')
            setName('')
            setDescription('')
    
        //Tyhjennetään lomake
        } catch (error){
            setError('Listan luominen epäonnistui.')
            setSuccess('')
        }
    };

    return (

    <div>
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
        <p>Kuvaus (vapaaehtoinen)</p>
        <textarea
            type="text"
            value={type}
            onChange={(e) => setType(e.target.value)}
            placeholder="Kirjoita kuvaus..."
            rows={5}
            maxLength={5000}       
        />

        <div className ="visbility-container">
        <p>Valitse</p>

        {/* Painikkeet julkisuudesta */}
        <button type= "button" onClick = {() => setVisibility('public')}>
            Julkinen
        </button>

        <button type= "button" onClick = {() => setVisibility('private')}>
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
  )
}
