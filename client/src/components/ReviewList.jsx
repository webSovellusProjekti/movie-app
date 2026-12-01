import React, { useEffect, useState } from 'react'
import { api } from '../services/api';
import ReviewCard from './ReviewCard';
import './Review.css'

export default function ReviewList({ movieId, refreshKey, userId, onEdit }) {

    // Haetut arvostelut
    const [reviews, setReviews] = useState([]);

    // Latauksen tila
    const [isLoading, setIsLoading] = useState(true);

    // Virheilmoitus
    const [error, setError] = useState("");

    // Poiston virhe
    const [deleteError, setDeleteError] = useState("");

    // Poistetaan arvostelua
    const [deletingReviewId, setDeletingReviewId] = useState(null);
    
    // Haetaan elokuvan julkiset arvostelut
    useEffect(() => {
        const fetchReviews = async () => {
            if (!movieId) {
                setError("Elokuvan tietoja ei löytynyt.");
                setIsLoading(false);
                return;
            }

            try {
                setIsLoading(true);
                setError("");

                // Haetaan arvostelut backendistä
                const data = await api(`/reviews/${movieId}`);
                setReviews(data.reviews || []);

            } catch (err) {
                setError(err.message || "Arvosteluiden hakeminen epäonnistui.");
            } finally {
                setIsLoading(false);
            }
        };

        fetchReviews();
    }, [movieId, refreshKey]);

    // Poistetaan oma arvostelu
    const handleDelete = async (reviewId) => {
        const confirmed = window.confirm(
            "Haluatko varmasti poistaa tämän arvostelun?"
        );

        if (!confirmed) return;

        try {
            setDeletingReviewId(reviewId);
            setDeleteError("");

            await api(`/reviews/${reviewId}`, {
                method: 'DELETE'
            });

            // Poistetaan arvostelu näkyvistä listalta
            setReviews(prev =>
                prev.filter(review => review.id !== reviewId)
            );
        } catch (err) {
            setDeleteError(
                err.message || "Arvostelun poistaminen epäonnistui."
            );
        } finally {
            setDeletingReviewId(null);
        }
    }

    // Latauksen aikana
    if (isLoading) {
        return <p>Haetaan arvosteluja...</p>
    }

    // Virhetilanne
    if (error) {
        return <p className="error-message">{error}</p>
    }

  return (
    <div className="review-list">

        {reviews.length === 0 ? (
            <p>Elokuvalla ei ole vielä arvosteluja.</p>
        ) : (
            //Näytetään kaikki haetut arvostelut
            reviews.map((review) => (
                <ReviewCard
                    key={review.id}
                    review={review}
                    isOwner={userId != null &&
                        String(review.user_id) === String(userId)}
                    onDelete={handleDelete}
                    isDeleting={deletingReviewId === review.id}
                    onEdit={onEdit}
                />
            ))
        )}
    </div>
  )
}
