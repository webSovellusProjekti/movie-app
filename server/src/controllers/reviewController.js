import { createReview as saveReview, getPublicReviews, deleteReview as removeReview, updateReview as editReview } from '../services/reviewService.js';

// Tallentaa käyttäjän julkisen arvostelun
export async function createReview(req, res) {
  const { id } = req.params;
  const { review, rating } = req.body;

  // Tarkistetaan elokuvan tunniste
  if (!/^\d+$/.test(id)) {
    return res.status(400).json({
      error: 'Virheellinen elokuvan tunniste.'
    });
  }

  // Tarkistetaan arvosana
if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
  return res.status(400).json({
    error: 'Arvosanan pitää olla kokonaisluku väliltä 1–5.'
  });
}

  // Tarkistetaan arvostelun sisältö
  if (typeof review !== 'string' || !review.trim()) {
    return res.status(400).json({
      error: 'Arvostelu ei voi olla tyhjä.'
    });
  }

  if (review.length > 5000) {
    return res.status(400).json({
      error: 'Arvostelu voi sisältää enintään 5000 merkkiä.'
    });
  }

  // Estetään HTML-tagit
  if (/<[^>]*>/.test(review)) {
    return res.status(400).json({
      error: 'Arvostelu ei voi sisältää HTML-tageja.'
    });
  }

  // Estetään linkit
  if (/(https?:\/\/|www\.)/i.test(review)) {
    return res.status(400).json({
      error: 'Arvostelu ei voi sisältää linkkejä.'
    });
  }

  try {
    const savedReview = await saveReview({
      tmdbId: Number(id),
      userId: req.session.user.id,
      body: review.trim(),
      rating
    });

    return res.status(201).json({
      message: 'Arvostelu julkaistiin onnistuneesti.',
      review: savedReview
    });

  } catch (err) {
    // Käyttäjä on jo arvostellut saman elokuvan
    if (err.code === '23505') {
      return res.status(409).json({
        error: 'Olet jo julkaissut arvostelun tästä elokuvasta.'
      });
    }

    console.error('Creating review failed:', err);

    return res.status(500).json({
      error: 'Arvostelun julkaiseminen epäonnistui.'
    });
  }
}

 // Hakee elokuvan julkiset arvostelut
export async function getMovieReviews(req, res) {
  const { id } = req.params;

  // Tarkistetaan elokuvan tunniste
  if (!/^\d+$/.test(id)) {
    return res.status(400).json({
      error: 'Virheellinen elokuvan tunniste.'
    });
  }

  try {
    const reviews = await getPublicReviews(Number(id));

    return res.status(200).json({ reviews });

  } catch (err) {
    console.error('Fetching reviews failed:', err);

    return res.status(500).json({
      error: 'Arvostelujen hakeminen epäonnistui.'
    });
  }
}

// Poistaa kirjautuneen käyttäjän oman arvostelun
export async function deleteReview(req, res) {
  const { reviewId } = req.params;

  // Tarkistetaan arvostelun tunniste
  if (!/^\d+$/.test(reviewId)) {
    return res.status(400).json({
      error: 'Virheellinen arvostelun tunniste.'
    });
  }

  try {
    const deleted = await removeReview(
      Number(reviewId),
      req.session.user.id
    );

    if (!deleted) {
      return res.status(404).json({
        error: 'Arvostelua ei löytynyt tai sinulla ei ole oikeutta poistaa sitä.'
      });
    }

    return res.status(200).json({
      message: 'Arvostelu poistettiin onnistuneesti.'
    });

  } catch (err) {
    console.error('Deleting review failed:', err);

    return res.status(500).json({
      error: 'Arvostelun poistaminen epäonnistui.'
    });
  }
}

// Päivitetään olemassa oleva arvostelu
export const updateReview = async (req, res) => {
  const { id } = req.params;
  const { review, rating } = req.body;

  // Tarkistetaan arvostelun tunniste
  if (!/^\d+$/.test(id) || Number(id) <= 0) {
    return res.status(400).json({
      error: 'Virheellinen arvostelun tunniste.'
    });
  }

  // Tarkistetaan arvosana
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({
      error: 'Arvosanan pitää olla kokonaisluku väliltä 1–5.'
    });
  }

  // Tarkistetaan arvostelun sisältö
  if (typeof review !== 'string' || !review.trim()) {
    return res.status(400).json({
      error: 'Arvostelu ei voi olla tyhjä.'
    });
  }

  if (review.length > 5000) {
    return res.status(400).json({
      error: 'Arvostelu voi sisältää enintään 5000 merkkiä.'
    });
  }

  if (/<[^>]*>/.test(review)) {
    return res.status(400).json({
      error: 'Arvostelu ei voi sisältää HTML-tageja.'
    });
  }

  if (/(https?:\/\/|www\.)/i.test(review)) {
    return res.status(400).json({
      error: 'Arvostelu ei voi sisältää linkkejä.'
    });
  }

  try {
    const updatedReview = await editReview(
      Number(id),
      req.session.user.id,
      review.trim(),
      rating
    );

    if (!updatedReview) {
      return res.status(404).json({
        error: 'Arvostelua ei löytynyt tai sinulla ei ole oikeutta muokata sitä.'
      });
    }

    return res.status(200).json({
      message: 'Arvostelu päivitettiin onnistuneesti.',
      review: updatedReview
    });

  } catch (err) {
    console.error('Updating review failed:', err);

    return res.status(500).json({
      error: 'Arvostelun päivittäminen epäonnistui.'
    });
  }
}
