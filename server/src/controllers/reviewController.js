import {
  createReview as saveReview,
  getPublicReviews,
  getGroupReviews,
  deleteReview as removeReview,
  updateReview as editReview
} from '../services/reviewService.js';

// Tallentaa käyttäjän arvostelun. Jos groupId on annettu, arvostelu on ryhmän arvostelu.
export async function createReview(req, res) {
  const { id } = req.params;
  const { review, rating, groupId } = req.body;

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

  // Ryhmän tunniste on valinnainen: puuttuva tarkoittaa julkista arvostelua
  const hasGroup = groupId !== undefined && groupId !== null;

  if (hasGroup && (!Number.isInteger(groupId) || groupId <= 0)) {
    return res.status(400).json({
      error: 'Virheellinen ryhmän tunniste.'
    });
  }

  try {
    const savedReview = await saveReview({
      tmdbId: Number(id),
      userId: req.session.user.id,
      body: review.trim(),
      rating,
      groupId: hasGroup ? groupId : null
    });

    // Käyttäjä ei ole ryhmän jäsen tai ryhmää ei ole
    if (!savedReview) {
      return res.status(404).json({
        error: 'Ryhmää ei löytynyt.'
      });
    }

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

    // Muut virheet välitetään keskitetylle virheenkäsittelijälle
    throw err;
  }
}

// Hakee elokuvan arvostelut: oletuksena julkiset, ?groupId= antaa ryhmän arvostelut jäsenelle
export async function getMovieReviews(req, res) {
  const { id } = req.params;
  const { groupId } = req.query;

  // Tarkistetaan elokuvan tunniste
  if (!/^\d+$/.test(id)) {
    return res.status(400).json({
      error: 'Virheellinen elokuvan tunniste.'
    });
  }

  if (groupId !== undefined) {
    if (typeof groupId !== 'string' || !/^\d+$/.test(groupId) || Number(groupId) <= 0) {
      return res.status(400).json({
        error: 'Virheellinen ryhmän tunniste.'
      });
    }

    if (!req.session?.user) {
      return res.status(401).json({
        error: 'Kirjautuminen vaaditaan.'
      });
    }

    const groupReviews = await getGroupReviews({
      tmdbId: Number(id),
      groupId: Number(groupId),
      userId: req.session.user.id
    });

    // Käyttäjä ei ole ryhmän jäsen tai ryhmää ei ole
    if (!groupReviews) {
      return res.status(404).json({
        error: 'Ryhmää ei löytynyt.'
      });
    }

    return res.status(200).json({ reviews: groupReviews });
  }

  const reviews = await getPublicReviews(Number(id));
  return res.status(200).json({ reviews });
}

// Poistetaan oma arvostelu
export async function deleteReview(req, res) {
  const { reviewId } = req.params;

  // Tarkistetaan arvostelun tunniste
  if (!/^\d+$/.test(reviewId) || Number(reviewId) <= 0) {
    return res.status(400).json({
      error: 'Virheellinen arvostelun tunniste.'
    });
  }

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
}

// Päivitetään olemassa oleva arvostelu
export async function updateReview(req, res) {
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
      error: 'Arvosanan pitää olla kokonaisluku väliltä 1-5.'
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
    message: 'Arvostelu päivitetään onnistuneesti.',
    review: updatedReview
  });
}
