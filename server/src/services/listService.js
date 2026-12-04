import { pool } from '../db.js';
import { getMovieDetails } from './tmdbService.js';


// Luodaan käyttäjälle uusi lista
export async function createList({ name, type, visibility, userId }) {
    const result = await pool.query(
        `INSERT INTO lists (name, type, visibility, user_id)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [name, type, visibility, userId]
    );

    return result.rows[0];
}

// Haetaan kirjautuneen käyttäjän listat
export async function getUserLists(userId) {
    const result = await pool.query(
        `SELECT *
         FROM lists
         WHERE user_id = $1
         ORDER BY created_at DESC`,
        [userId]
    );

    return result.rows;
}

// Lisää elokuvan listalle
export async function movieAddition({ listId, movieId, userId }) {
    const client = await pool.connect();

    try {
        await client.query('BEGIN');

        // Tarkistetaan, että lista kuuluu käyttäjälle
        const listResult = await client.query(
            `SELECT id
             FROM lists
             WHERE id = $1 AND user_id = $2`,
            [listId, userId]
        );

        if (listResult.rows.length === 0) {
            await client.query('ROLLBACK');
            return { notFound: true };
        }

        // Etsitään elokuva TMDB-tunnisteella
        let movieResult = await client.query(
            `SELECT id
             FROM movies
             WHERE tmdb_id = $1`,
            [movieId]
        );

        // Jos elokuvaa ei löydy, lisätään se movies-tauluun
        if (movieResult.rows.length === 0) {
            movieResult = await client.query(
                `INSERT INTO movies (tmdb_id)
                 VALUES ($1)
                 ON CONFLICT (tmdb_id) DO UPDATE
                 SET tmdb_id = EXCLUDED.tmdb_id
                 RETURNING id`,
                [movieId]
            );
        }

        // Käytetään oman tietokannan elokuvatunnistetta
        const localMovieId = movieResult.rows[0].id;

        // Lisätään elokuva listalle
        const insertResult = await client.query(
            `INSERT INTO list_items (list_id, movie_id)
             VALUES ($1, $2)
             ON CONFLICT (list_id, movie_id) DO NOTHING
             RETURNING list_id`,
            [listId, localMovieId]
        );

        await client.query('COMMIT');

        if (insertResult.rows.length === 0) {
            return { alreadyAdded: true };
        }

        return { added: true };

    } catch (error) {
        await client.query('ROLLBACK');
        throw error;

    } finally {
        client.release();
    }
}

// Haetaan käyttäjän listan elokuvat
export async function getListMovies({ listId, userId }) {
    // Tarkistetaan, että lista kuuluu käyttäjälle
    const listResult = await pool.query(
        `SELECT id
         FROM lists
         WHERE id = $1 AND user_id = $2`,
        [listId, userId]
    );

    if (listResult.rows.length === 0) {
        return { notFound: true };
    }

    const result = await pool.query(
        `SELECT movies.tmdb_id
        FROM list_items
        JOIN movies ON list_items.movie_id = movies.id
        WHERE list_items.list_id = $1
        ORDER BY list_items.added_at DESC`,
        [listId]
    );

    const movies = await Promise.all(
        result.rows.map(movie => getMovieDetails(movie.tmdb_id))
    );

    return { movies };
}
// Listan poistaminen
export async function deleteList({ listId, userId }) {
    const result = await pool.query(
        `DELETE FROM lists
        WHERE id = $1 AND user_id = $2
        RETURNING id`,
        [listId, userId]
    );

    if (result.rows.length === 0) {
        return { notFound: true };
    }

    return { deleted: true };
}