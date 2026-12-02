import { pool } from '../db.js';

// Luodaan käyttäjälle uusi lista
export async function createList({ name, type, visibility, userId }) {
    const result = await pool.query(
        `INSERT INTO lists (name, type, visibility, user_id)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [name, type, visibility, userId]
    )

    return result.rows[0]
}

// Haetaan kirjautuneen käyttäjän listat
export async function getUserLists(userId) {
    const result = await pool.query(
        `SELECT *
         FROM lists
         WHERE user_id = $1
         ORDER BY created_at DESC`,
        [userId]
    )

    return result.rows
}

// Lisää elokuvan listalle
export async function movieAddition({ listId, movieId, userId }) {
    // Tarkistetaan, että lista kuuluu käyttäjälle
    const listResult = await pool.query(
        `SELECT id FROM lists
         WHERE id = $1 AND user_id = $2`,
        [listId, userId]
    );

    if (listResult.rows.length === 0) {
        return { notFound: true };
    }

    // Lisätään elokuva listalle
    const insertResult = await pool.query(
        `INSERT INTO list_movies (list_id, movie_id)
         VALUES ($1, $2)
         ON CONFLICT (list_id, movie_id) DO NOTHING
         RETURNING list_id`,
        [listId, movieId]
    );

    if (insertResult.rows.length === 0) {
        return { alreadyAdded: true };
    }

    return { added: true };
}