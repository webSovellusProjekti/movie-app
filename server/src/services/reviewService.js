// Vastaa arvostelujen tietokantatoiminnoista

import { pool } from '../db.js';

// Tarkistaa, onko käyttäjä ryhmän jäsen
async function isGroupMember(groupId, userId) {
  const result = await pool.query(
    `SELECT 1 FROM group_members
    WHERE group_id = $1 AND user_id = $2`,
    [groupId, userId]
  );

  return result.rows.length > 0;
}

// Tallentaa uuden arvostelun. Jos groupId on annettu, arvostelu on ryhmän arvostelu
// ja sen saa kirjoittaa vain ryhmän jäsen. Palauttaa null, jos käyttäjä ei ole jäsen.
export async function createReview({ tmdbId, userId, body, rating, groupId = null }) {

  // Tarkistetaan arvosana
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new Error('Arvosanan pitää olla kokonaisluku väliltä 1–5.');
  }

  // Ryhmän arvostelun saa kirjoittaa vain ryhmän jäsen
  if (groupId !== null && !(await isGroupMember(groupId, userId))) {
    return null;
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Haetaan elokuvan sisäinen ID TMDB-tunnisteen perusteella.
    // Jos elokuvaa ei vielä löydy movies-taulusta, luodaan sille rivi.
    const movieResult = await client.query(
      `INSERT INTO movies (tmdb_id)
       VALUES ($1)
       ON CONFLICT (tmdb_id)
       DO UPDATE SET tmdb_id = EXCLUDED.tmdb_id
       RETURNING id`,
      [tmdbId]
    );

    const movieId = movieResult.rows[0].id;

    // Tallennetaan arvostelu
    const reviewResult = await client.query(
      `INSERT INTO reviews (user_id, movie_id, rating, body, visibility, group_id)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, user_id, movie_id, rating, body, visibility, group_id, created_at`,
      [userId, movieId, rating, body, groupId === null ? 'public' : 'group', groupId]
    );

    await client.query('COMMIT');

    return reviewResult.rows[0];

  } catch (err) {
    await client.query('ROLLBACK');
    throw err;

  } finally {
    client.release();
  }
}

// Hakee elokuvan julkiset arvostelut
export async function getPublicReviews(tmdbId) {
  const result = await pool.query(
    `SELECT
       r.id,
       r.user_id,
       r.rating,
       r.body,
       r.created_at,
       u.username
     FROM reviews r
     JOIN movies m ON r.movie_id = m.id
     JOIN users u ON r.user_id = u.id
     WHERE m.tmdb_id = $1
       AND r.visibility = 'public'
     ORDER BY r.created_at DESC`,
    [tmdbId]
  );

  return result.rows;
}

// Hakee elokuvan arvostelut yhdelle ryhmälle. Vain ryhmän jäsen saa nähdä ne.
// Palauttaa null, jos käyttäjä ei ole ryhmän jäsen tai ryhmää ei ole.
export async function getGroupReviews({ tmdbId, groupId, userId }) {
  if (!(await isGroupMember(groupId, userId))) {
    return null;
  }

  const result = await pool.query(
    `SELECT
       r.id,
       r.user_id,
       r.rating,
       r.body,
       r.created_at,
       u.username
     FROM reviews r
     JOIN movies m ON r.movie_id = m.id
     JOIN users u ON r.user_id = u.id
     WHERE m.tmdb_id = $1
        AND r.group_id = $2
     ORDER BY r.created_at DESC`,
    [tmdbId, groupId]
  );

  return result.rows;
}

// Poistaa käyttäjän oman arvostelun
export async function deleteReview(reviewId, userId) {
  const result = await pool.query(
    `DELETE FROM reviews
     WHERE id = $1 AND user_id = $2
     RETURNING id`,
    [reviewId, userId]
  );

  return result.rowCount > 0;
}

// Päivittää käyttäjän oman arvostelun
export async function updateReview(reviewId, userId, body, rating) {
  const result = await pool.query(
    `UPDATE reviews
     SET rating = $1, body = $2
     WHERE id = $3 AND user_id = $4
     RETURNING id, user_id, movie_id, rating, body, visibility, created_at`,
    [rating, body, reviewId, userId]
  );

  return result.rows[0] || null;
}
