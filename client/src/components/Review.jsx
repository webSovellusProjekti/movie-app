import React, { useState } from 'react';
import ReviewForm from './ReviewForm';
import ReviewList from './ReviewList';
import { useAuth } from '../context/AuthProvider';
import './Review.css'

export default function Review({ movieId }) {

    // Arvostelulistan päivityksen hallinta
    const [refreshKey, setRefreshKey] = useState(0);
    const { user } = useAuth();

    const [editingReview, setEditingReview] = useState(null);

    // Kutsutaan, kun uusi arvostelu on julkaistu
    const handleReviewCreated = () => {
        setRefreshKey(prev => prev +1);
    }

    return (
      <section className="review-section">

            <h2>Arvostelut</h2>

            {/* Uuden arvostelun julkaiseminen */}
            {user && (
                <ReviewForm 
                    movieId={movieId} 
                    onReviewCreated={handleReviewCreated}
                    reviewToEdit={editingReview}
                    onCancelEdit={() => setEditingReview(null)}
                />
            )}

            {/* Julkaistujen arvosteluiden näyttäminen */}
            <ReviewList 
                movieId={movieId} 
                refreshKey={refreshKey}
                userId={user?.id}
                onEdit={setEditingReview}
            />

        </section>
    );
}