import React from 'react'
import { useState, useEffect } from 'react'
import { api } from '../services/api' 
import NewGroup from '../components/NewGroup'
import { useNavigate } from 'react-router-dom'
import './Groups.css'

export default function Groups() {

    //Haetaan ryhmät tietokannasta
    const [groups, setGroups] = useState([])

    //Haetaan tietoja
    const [searchTerm, setSearchTerm] = useState('');

    // Näytettävät ryhmät
    const [filteredGroups, setFilteredGroups] = useState([])

    const [activeTab, setActiveTab] = useState('public')

    const navigate = useNavigate();

    //Suoritetaan ensimmäisenä sivun lataamisesta
    async function fetchGroups() {
            try{
                const data = await api('/groups')
                setGroups(data.groups)
                setFilteredGroups(data.groups)
            }
            catch(error){
                console.error('Ryhmien haku epäonnistui:',error)
            }
        }
    // Haetaan ryhmät sivun latautuessa
    useEffect(() => {
        fetchGroups()
    }, [])
    
    // Suodatetaan ryhmät hakusanan perusteella
    function handleSearch(event) {
        event.preventDefault()

        const results = groups.filter((group) =>
            group.name.toLowerCase().includes(searchTerm.toLowerCase())
        )

        setFilteredGroups(results)
    }

    const publicGroups = filteredGroups
        .filter((group) => group.visibility === 'public')
        .sort((a, b) => a.name.localeCompare(b.name, 'fi', { sensitivity: 'base'}))

    const privateGroups = filteredGroups
        .filter((group) => group.visibility === 'private')
        .sort((a, b) => a.name.localeCompare(b.name, 'fi', { sensitivity: 'base'}))

  return (
    <div>
        
        <div className = "groups-container">
        <h1>Ryhmät</h1>
        
            {/* enter painikkeen toimivuus */}
            <form onSubmit={(e) => {
                e.preventDefault();
                handleSearch(e);
            }}>
                <input
                    type="text"
                    name="search"
                    placeholder="Hae ryhmiä"

                    value={searchTerm}
                    // Tallennetaan hakusana searchTerm tilaan
                    onChange={(e) => setSearchTerm(e.target.value)}/> 

                    <button type="submit">Hae</button>
            </form>

        </div>

        {/* Mobiilin välilehdet */}
        <div className="groups-tabs">
            <button
                type="button"
                className={activeTab === 'public' ? 'active' : ''}
                onClick={() => setActiveTab('public')}
            >
                Julkiset ({publicGroups.length})
            </button>

            <button
                type="button"
                className={activeTab === 'private' ? 'active' : ''}
                onClick={() => setActiveTab('private')}
            >
                Yksityiset ({privateGroups.length})
            </button>
        </div>
                    
        <div className="groups-columns">

            {/* Julkiset ryhmät */}
            <div className={`group-column public-column ${activeTab === 'public' ? 'tab-active' : ''}`}>
                <h3>Julkiset</h3>

                {publicGroups.length === 0 ? (
                    <p className="no-results">Ei haku tuloksia</p>
                ) : (
                    publicGroups.map((group) => (
                        <div key={group.id} className="searchGroups-container">
                            <div onClick={() => navigate(`/ryhmat/${group.id}`)}>
                                <h4>{group.name}</h4>
                                <p>{group.description}</p>
                            </div>
                        </div>
                    ))
                )}
            </div>

            {/* Yksityiset ryhmät */}
            <div className={`group-column private-column ${activeTab === 'private' ? 'tab-active' : ''}`}>
                <h3>Yksityiset</h3>

                {privateGroups.length === 0 ? (
                    <p className="no-results">Ei haku tuloksia</p>
                ) : (
                    privateGroups.map((group) => (
                        <div key={group.id} className="searchGroups-container">
                            <div onClick={() => navigate(`/ryhmat/${group.id}`)}>
                                <h4>{group.name}</h4>
                                <p>{group.description}</p>
                            </div>
                        </div>
                    ))
                )}
                            </div>

        </div> 

        {/* Ohjautuu NewGroup komponenttiin */}
        <NewGroup onGroupCreated={fetchGroups}/>

    </div>
  )
}
