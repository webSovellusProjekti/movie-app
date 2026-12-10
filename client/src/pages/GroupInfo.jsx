import React from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useState, useEffect } from 'react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthProvider';
import './GroupInfo.css'

export default function GroupInfo() {
    
    const { id } = useParams();
    
    const { user } = useAuth();

    const [groups, setGroups] = useState(null);

    // Ryhmän listat
    const [groupLists, setGroupLists] = useState([]);

    // Ryhmälistojen elokuvat
    const [listMovies, setListMovies] = useState({});

    // Uuden ryhmälistan nimi
    const [newListName, setNewListName] = useState("");

    // Ilmoitus listan luomisesta
    const [listMessage, setListMessage] = useState("");

    const navigate = useNavigate();

    // Yksityisen ryhmän kutsulinkki
    const [inviteLink, setInviteLink] = useState("");
    const [inviteMessage, setInviteMessage] = useState("");

    // Yksityisen ryhmän liittymispyyntö
    const [joinRequests, setJoinRequests] = useState([]);
    const [requestMessage, setRequestMessage] = useState("");

    // Haetaan ryhmän listat ja niiden elokuvat
    async function fetchGroupLists() {
        try {
            const listData = await api(`/groups/${id}/lists`);
            const lists = listData.lists ?? [];

            setGroupLists(lists);

            // Haetaan jokaisen listan elokuvat
            const movieResults = await Promise.all(
                lists.map(async (list) => {
                    const movieData = await api(`/lists/${list.id}/movies`);

                    return [list.id, movieData.movies ?? []];
                })
            );

            setListMovies(Object.fromEntries(movieResults));

        } catch (error) {
            console.error('Ryhmän listojen haku epäonnistui:', error);
        }
    }

    // Elokuvan poistaminen ryhmälistalta
    const removeGroupListMovie = async (listId, movieId) => {
        try {
            await api(`/lists/${listId}/movies/${movieId}`, {
                method: 'DELETE'
            });

            // Päivitetään näkymä ilman sivun uudelleenlatausta
            setListMovies(prev => ({
                ...prev,
                [listId]: prev[listId].filter(movie => movie.id !== movieId)
            }));

        } catch (error) {
            console.error('Elokuvan poistaminen epäonnistui:', error);
            alert(error.message);
        }
    };

    useEffect(() => {
 
        async function GroupsInfo(){
            try {
             //Kutsutaan api-funktiota ja pyydetään tietoja backendiltä
             const data = await api(`/groups/${id}`);
             //Sijoitetaan tieto group tilaan.
             setGroups(data.group);

             // Haetaan ryhmän listat ja niiden elokuvat
            if (data.group.is_member) {
                await fetchGroupLists();
            } else {
                setGroupLists([]);
                setListMovies({});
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

        // Päivitetään ryhmän listat ja niiden elokuvat
        await fetchGroupLists();

        // Tyhjennetään lomake ja ilmoitus
        setNewListName('');
        setListMessage('Lista luotiin onnistuneesti!');

    } catch (error) {
        console.error('Ryhmän listan luominen epäonnistui:', error);
        setListMessage(error.message);
    }
};

const CreateInviteLink = async () => {
    try {
        const data = await api(`/groups/${id}/invite`, {
            method: 'POST'
        });

        const link = `${window.location.origin}/ryhmat/kutsu/${data.token}`;

        setInviteLink(link);
        setInviteMessage("Kutsulinkki luotiin onnistuneesti!")
    } catch (error) {
        console.error("Kursulinkin luominen epäonnistui: ", error);
        setInviteMessage(error.message);
    }
};

const CopyInviteLink = async () => {
    try {
        await navigator.clipboard.writeText(inviteLink);
        setInviteMessage("Kutsulinkki kopioitu!");
    } catch (error) {
        console.error("Kutsulinkin kopiointi epäonnistui:", error);
        setInviteMessage("Kopiointi epäonnistui.");
    }
};

// Liittymispyynnön hyväksyminen tai hylkääminen
const DecideJoinRequest = async (userId, approve) => {
    try {
        const action = approve ? 'approve' : 'reject';

        const data = await api(
            `/groups/${id}/requests/${userId}/${action}`,
            {
                method: 'POST'
            }
        );

        setRequestMessage(data.message);

        // Haetaan päivitetyt ryhmän tiedot
        const groupData = await api(`/groups/${id}`);
        setGroups(groupData.group);

        // Haetaan päivitetyt liittymispyynnöt
        const requestData = await api(`/groups/${id}/requests`);
        setJoinRequests(requestData.requests ?? []);

    } catch (error) {
        console.error('Liittymispyynnön käsittely epäonnistui:', error);
        setRequestMessage(error.message);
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

        // Haetaan ryhmän listat ja niiden elokuvat
        await fetchGroupLists();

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
   

return (
    <div className="group-page">

        {/* Ryhmän otsikko ja tiedot */}
        <section className="group-header">

            <h1>{groups.name}</h1>

            {groups.description && (
                <p className="group-description">
                    {groups.description}
                </p>
            )}

            <div className="group-meta">
                <span>
                    {groups.visibility === 'public'
                        ? 'Julkinen ryhmä'
                        : 'Yksityinen ryhmä'}
                </span>

                <span>·</span>

                <span>{groups.member_count} jäsentä</span>
            </div>

            {/* Yksityisen ryhmän ylläpitäjän kutsulinkki */}
            {groups.visibility === 'private' &&
                groups.members?.some(
                    member => member.id === user?.id && member.role === 'admin'
                ) && (
                    <div className="invite-container">

                        <button onClick={CreateInviteLink}>
                            Luo kutsulinkki
                        </button>

                        {inviteMessage && (
                            <p>{inviteMessage}</p>
                        )}

                        {inviteLink && (
                            <div>
                                <input
                                    type="text"
                                    value={inviteLink}
                                    readOnly
                                />

                                <button onClick={CopyInviteLink}>
                                    Kopioi kutsulinkki
                                </button>
                            </div>
                        )}

                    </div>
                )}

        </section>


        {/* Ryhmän listat */}
        <section className="list-container">

            <div className="group-lists-header">
                <h3>Ryhmän listat</h3>

                {/* Uuden listan luominen */}
                {groups.is_member && (
                    <form onSubmit={CreateGroupList}>

                        <input
                            type="text"
                            value={newListName}
                            onChange={(e) => setNewListName(e.target.value)}
                            placeholder="Uuden listan nimi"
                            maxLength={100}
                        />

                        <button type="submit">
                            Luo lista
                        </button>

                    </form>
                )}
            </div>

            {listMessage && (
                <p>{listMessage}</p>
            )}

            {groups.is_member ? (

                groupLists.length > 0 ? (

                    <div className="group-lists-grid">

                        {groupLists.map(list => (

                            <div key={list.id} className="group-list">

                                <h4>{list.name}</h4>

                                {(listMovies[list.id] ?? []).length === 0 ? (

                                    <p>Listalla ei ole vielä elokuvia.</p>

                                ) : (

                                    <ul className="group-list-movies">
                                        {listMovies[list.id].map(movie => (
                                            <li key={movie.id}>
                                                <span onClick={() => navigate(`/movies/${movie.id}`)}>
                                                    {movie.title}
                                                </span>

                                                <button
                                                    type="button"
                                                    onClick={(event) => {
                                                        event.preventDefault();
                                                        event.stopPropagation();
                                                        removeGroupListMovie(list.id, movie.id);
                                                    }}
                                                >
                                                    Poista
                                                </button>
                                            </li>
                                        ))}
                                    </ul>

                                )}

                            </div>

                        ))}

                    </div>

                ) : (

                    <p>Ryhmällä ei ole vielä listoja.</p>

                )

            ) : (

                <p>Liity ryhmään nähdäksesi sen listat.</p>

            )}

        </section>

         {/* Yksityisen ryhmän liittymispyynnöt */}
        {groups.visibility === 'private' &&
            groups.members?.some(
                member => member.id === user?.id && member.role === 'admin'
            ) && (
                <section className="requests-container">

                    <h3>Liittymispyynnöt</h3>

                    {requestMessage && (
                        <p>{requestMessage}</p>
                    )}

                    {joinRequests.length > 0 ? (
                        joinRequests.map(request => (
                            <div key={request.id} className="join-request">

                                <p>{request.username}</p>

                                <p>
                                    {new Date(request.created_at).toLocaleString('fi-FI')}
                                </p>

                                <button
                                    onClick={() => DecideJoinRequest(request.id, true)}
                                >
                                    Hyväksy
                                </button>

                                <button
                                    onClick={() => DecideJoinRequest(request.id, false)}
                                >
                                    Hylkää
                                </button>

                            </div>
                        ))
                    ) : (
                        <p>Ei odottavia liittymispyyntöjä.</p>
                    )}

                </section>
            )}


        {/* Sivun alareunan painikkeet */}
        <div className="group-page-actions">

            <button onClick={() => navigate('/ryhmat')}>
                Takaisin ryhmiin
            </button>

            {groups.is_member ? (

                <button onClick={LeaveGroup}>
                    Poistu ryhmästä
                </button>

            ) : (

                <button onClick={JoinGroup}>
                    Liity ryhmään
                </button>

            )}

        </div>

    </div>
)

}
