import React, { useState, useEffect } from 'react'
import { api } from '../services/api'
import './Review.css'

export default function ReviewForm({ movieId, onReviewCreated, reviewToEdit, onCancelEdit }) {

    // Voi kirjoittaa input laatikkoon arvostelun
    const [formData, setFormData] = useState({
        review: "",
        rating: 0
    });

    // Virheilmoitus
    const [error, setError] = useState();

    // Onnistumisviesti
    const [success, setSuccess] = useState();

    // Tallennuksen tila
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        if (reviewToEdit) {
            setFormData({
                review: reviewToEdit.body || "",
                rating: reviewToEdit.rating
            })
        }
    }, [reviewToEdit])

    // Tallennetaan syötetty teksti
    const handleChange = (event) => {
        const { name, value } = event.target;

        setFormData({
            ...formData,
            [name]: value
        });

        setError("");
        setSuccess("");
    };

    // Tarkistetaan arvostelun sisältö
    const validateReview = (review) => {

        // Tyhjä arvostelu
        if (!review.trim()) {
            return "Tyhjää arvostelua ei voi julkaista.";
        }

        if (review.length > 5000) {
            return "Arvostelu voi sisältää enintään 5000 merkkiä."
        }

        // HTML-tagit ja mahdolliset koodimerkinnät
        if (/<[^>]*>/.test(review)) {
            return "Arvostelu ei voi sisältää HTML-tageja tai koodimerkintöjä.";
        }

        // URL-osoitteet
        const urlPattern = /(https?:\/\/|www\.)/i;

        if (urlPattern.test(review)) {
            return "Arvostelu ei voi sisältää linkkejä."
        }

        return null;
    }

    const handleRating = (rating) => {
        setFormData({
            ...formData,
            rating: rating
        });

        setError("");
        setSuccess("");
    }

    // Peruutetaan arvostelun kirjoittaminen tai muokkaaminen
    const handleCancel = () => {
        setFormData({
            review: "",
            rating: 0
        });

        setError("");
        setSuccess("");

        if (reviewToEdit) {
            onCancelEdit?.();
        }
    };

    // Arvostelun julkaisu
    const handleSubmit = async (event) => {
        event.preventDefault();

        setError("");
        setSuccess("");

        const validateError = validateReview(formData.review);

        if (validateError) {
            setError(validateError);
            return;
        }

        // Elokuvan ID tarkistetaan ennen lähettämistä
        if (!movieId) {
            setError("Elokuvan tietoja ei löytynyt.");
            return;
        }

        // Tarkistetaan tähtiarvosana
        if (formData.rating < 1 || formData.rating > 5) {
            setError("Valitse arvosana 1–5 tähteä.");
            return;
        }

        // Backend yhteys
        try {
            setIsSubmitting(true);

            // Lähetetään arvostelu backendille
            if (reviewToEdit) {
                // Päivitetään olemassa olevaa arvostelua
                await api(`/reviews/${reviewToEdit.id}`, {
                    method: 'PUT',
                    body: JSON.stringify({
                        review: formData.review.trim(),
                        rating: formData.rating
                    })
                })
            } else {
                // Luodaan uusi arvostelu
                await api(`/reviews/${movieId}`,{
                    method: 'POST',
                    body: JSON.stringify({
                        review: formData.review.trim(),
                        rating: formData.rating
                    })
                });
            }

             // Ilmoitetaan Review-komponentille onnistuneesta julkaisusta
            onReviewCreated?.();

            // Tyhjennetään tekstikenttä onnistuneen julkaisun jälkeen
            if (reviewToEdit) {
                onCancelEdit?.();
                setFormData({
                    review: "",
                    rating: 0
                });
            } else {
                setFormData({
                    review: "",
                    rating: 0
                });
                setSuccess("Arvostelu julkaistiin onnistuneesti");
            }

        } catch (err) {
            setError(err.message || "Arvostelun julkaiseminen epäonnistui.");

        } finally {
            setIsSubmitting(false);
        }
    };

    // Estetään kuvien liittäminen tekstikenttään
    const handlePaste = (event) => {
        const clipboardItems = event.clipboardData.items;

        for (const item of clipboardItems) {
            if (item.type.startsWith("image/")) {
                event.preventDefault();
                setError("Kuvien liittäminen arvosteluun ei ole sallittua.");
                return;
            }
        }
    }

  return (
    <div className="review-card">
        <h3>{reviewToEdit ? "Muokkaa arvostelua" : "Kirjoita arvostelu"}</h3>

        <form className="review-form" onSubmit={handleSubmit}>
            <textarea
                name="review"
                value={formData.review}
                onChange={handleChange}
                onPaste={handlePaste}
                placeholder="Kirjoita arvostelu..."
                rows={5}
                maxLength={5000}
                disabled={isSubmitting}
            />

            {/* virheilmoitus */}
            {error && (
                <p className="error-message">{error}</p>
            )}

            {/* Onnistumisviesti */}
            {success && (
                <p className="success-message">{success}</p>
            )}

            {/* Tähtiarvosana */}
            <div className="rating-input">

                <p>Anna elokuvalle arvosana:</p>

                <div className="rating-stars">
                    {[1, 2, 3, 4, 5].map((star) => (
                        <button
                            key={star}
                            type="button"
                            onClick={() => handleRating(star)}
                            className={star <= formData.rating ? "star selected" : "star"}
                            aria-label={`${star} tähteä`}
                            aria-pressed={formData.rating === star}
                        >
                            {star <= formData.rating ? "★" : "☆"}
                        </button>
                    ))}
                </div>

            </div>

            {/* Julkinen vai yksityinen */}

            <button type="submit" disabled={isSubmitting}>
                {isSubmitting ? "Tallennetaan..." : reviewToEdit ? "Tallenna muutokset" : "Julkaise"}
            </button>

            <button
                type="button"
                onClick={handleCancel}
                disabled={isSubmitting}
            >
                Peruuta
            </button>
        </form>
    </div>
  )
}
