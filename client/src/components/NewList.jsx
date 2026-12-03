import React from 'react'
import { useState } from 'react'
import { api } from '../services/api' //api-funktion käyttämiseen
// import './NewList.css'

export default function NewList() {

    //nimeen
    const [name, setName] = useState('')
    
    //Kuvaukseen
    const [description, setDescription] = useState('')
    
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
                    type:'custom',
                    visibility: visibility,
                    })
                });
    
                setSuccess('Lista luotu onnistuneesti!')
                setError('')
                setName('')
                setDescription('')
    
            //Tyhjennetään lomake
            } catch (error){
                console.log('Listan luominen epäonnistui', error)
                setError('Listan luominen epäonnistui.')
                setSuccess('')
            }
        };
  return (

    <div>
        <h3>Uusi ryhmä</h3>

        <form onSubmit={newList}>

        <p>Ryhmän nimi</p>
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
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Kirjoita kuvaus..."
            rows={5}
            maxLength={5000}       
        />
        
        {/* Painikkeet julkisuudesta */}
        <button type= "button" onClick = {() => setVisibility('public')}>
            Julkinen
        </button>

        <button type= "button" onClick = {() => setVisibility('private')}>
            Yksityinen
        </button>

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
