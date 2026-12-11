import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import './MovieCard.css'

export default function MovieCard({movie, isLoggedIn, userId, userLists = [], groupLists = [], onSelectList, isLink = true, success, alreadyAdded = false }) {
    //Katsotaan elokuvanm url osite ja jos ei löydy niin arvoksi null
    const posterUrl = movie.poster_path 
    ? `https://image.tmdb.org/t/p/w500${movie.poster_path}` 
    : null;

    // Näytetään vain käyttäjän omistamat listat
    const allowedUserLists = userLists.filter(
        list => userId != null && String(list.user_id) === String(userId)
    );

    // Ryhmälistat tulevat jo palvelimelta jäsenyyden perusteella
    const allowedGroupLists = groupLists;

    const hasAvailableLists = allowedUserLists.length > 0 || allowedGroupLists.length > 0;
        
    // Pudotusvalikon avaaminen ja sulkeminen
    const [showLists, setShowLists] = useState(false);

    // Kortin sisältö
    const cardContent = (
        <>
            {posterUrl && (
                <img src={posterUrl} alt={movie.title} />
            )}

            <h3>{movie.title}</h3>
            <p>{movie.release_date?.slice(0, 4)}</p>
        </>
    );

return (
    <div className="movie-card-wrapper">

        {isLink ? (
            <Link to={`/movies/${movie.id}`} className="movie-card">
                {cardContent}
            </Link>
        ) : (
            <div className="movie-card">
                {cardContent}
            </div>
        )}

        {isLoggedIn && onSelectList && (
            <div className="movie-card-add">

                <button
                    type="button"
                    className='add-to-list-button'
                    onClick={() => setShowLists(!showLists)}
                >
                    <span className='add-icon'>+</span>
                    Lisää listalle
                </button>

                
                {showLists && (
                    <>
                        {hasAvailableLists ? (
                            <>
                                {allowedUserLists.length > 0 && (
                                    <select
                                        defaultValue=""
                                        onChange={(e) => {
                                            if (e.target.value) {
                                                onSelectList(movie, e.target.value);
                                                setShowLists(false);
                                            }
                                        }}
                                    >
                                        <option value="" disabled>
                                            Käyttäjän listat
                                        </option>

                                        {allowedUserLists.map((list) => (
                                            <option key={`user-${list.id}`} value={list.id}>
                                                {list.name}
                                            </option>
                                        ))}
                                    </select>
                                )}

                                {allowedGroupLists.length > 0 && (
                                    <select
                                        defaultValue=""
                                        onChange={(e) => {
                                            if (e.target.value) {
                                                onSelectList(movie, e.target.value);
                                                setShowLists(false);
                                            }
                                        }}
                                    >
                                        <option value="" disabled>
                                            Ryhmien listat
                                        </option>

                                        {allowedGroupLists.map((list) => (
                                            <option key={`group-${list.id}`} value={list.id}>
                                                {list.group_name} - {list.name}
                                            </option>
                                        ))}
                                    </select>
                                )}
                            </>
                        ) : (
                            <p>Sinulla ei ole listoja, joihin voit lisätä elokuvia.</p>
                        )}
                    </>
                )}


            {success && (
                <p className="success-message">
                    Elokuva lisäys onnistui!
                </p>
            )}

            {alreadyAdded && (
                <p className="error-message">
                    Elokuva on jo tällä listalla!
                </p>
            )}

        </div>
    )}
</div>
)};