import React from 'react';
import './Review.css'

export default function ReviewCard({ review, isOwner, onDelete, isDeleting, onEdit }) {

    // Muutetaan julkaisupäivä suomalaiseen muotoon
    const reviewDate = new Date(review.created_at).toLocaleDateString('fi-FI');

    return (
        <div className="review-item">

            {/* Käyttäjänimi ja julkaisupäivä */}
            <div className="review-header">
                <strong>{review.username}</strong>
                <span>{reviewDate}</span>
            </div>

            {/* Tähtiarvosana */}
            <div
                className="review-rating"
                aria-label={`Arvosana ${review.rating} / 5`}
            >
                {[1, 2, 3, 4, 5].map((star) => (
                    <span key={star}>
                        {star <= review.rating ? "★" : "☆"}
                    </span>
                ))}
            </div>

            {/* Arvostelun sisältö */}
            <p>{review.body}</p>

            {/* Poistopainike ja editointi vain omalle arvostelulle */}
            {isOwner && (
                <div className="review-actions">
                    <button
                        type="button"
                        onClick={() => onEdit(review)}
                    >
                        Muokkaa
                    </button>

                    <button
                        type="button"
                        className="delete-review-button"
                        onClick={() => onDelete(review.id)}
                        disabled={isDeleting}
                    >
                        {isDeleting ? "Poistetaan..." : "Poista arvostelu"}
                    </button>
                </div>
            )}

        </div>
    );
}
