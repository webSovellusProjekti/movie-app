import { pool } from '../db.js';
import { getMovieDetails } from './tmdbService.js';


// Luodaan käyttäjälle tai ryhmälle uusi lista
export async function createList({ name, description = null, type = 'custom', visibility = 'private', userId = null, groupId = null }) {
    const result = await pool.query(
        `INSERT INTO lists (name, description, type, visibility, user_id, group_id)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`,
        [name, description, type, visibility, userId, groupId]
    );

    return result.rows[0];
}


 // Haetaan ryhmän listat
export async function getGroupLists({ groupId, userId }) {
    const result = await pool.query(
        `SELECT lists.*
         FROM lists
         INNER JOIN group_members
            ON lists.group_id = group_members.group_id
         WHERE lists.group_id = $1
         AND group_members.user_id = $2
         ORDER BY lists.created_at DESC`,
        [groupId, userId]
    );

    return result.rows;
}


// Haetaan kirjautuneen käyttäjän listat
export async function getUserLists(userId) {
    const result = await pool.query(
        `SELECT *
         FROM lists
         WHERE visibility = 'public'
         OR user_id = $1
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
        // tai ryhmälle, jonka jäsen käyttäjä on
        const listResult = await pool.query(
            `SELECT id
             FROM lists
             WHERE lists.id = $1
             AND (
                lists.visibility = 'public'
                OR lists.user_id = $2
                OR EXISTS (
                    SELECT 1
                    FROM group_members
                    WHERE group_members.group_id = lists.group_id
                    AND group_members.user_id = $2
                )
             )`,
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

// Haetaan käyttäjän tai ryhmän listan elokuvat
export async function getListMovies({ listId, userId }) {
    // Tarkistetaan, että lista kuuluu käyttäjälle
    // tai ryhmälle, jonka jäsen käyttäjä on
    const listResult = await pool.query(
        `SELECT id
         FROM lists
         WHERE lists.id = $1
         AND (
            lists.visibility = 'public'
            OR lists.user_id = $2
            OR EXISTS (
                SELECT 1
                FROM group_members
                WHERE group_members.group_id = lists.group_id
                AND group_members.user_id = $2
            )
         )`,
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
        WHERE id = $1
        AND (
            user_id = $2
            OR EXISTS (
                SELECT 1
                FROM group_members
                WHERE group_members.group_id = lists.group_id
                AND group_members.user_id = $2
            )
        )
        RETURNING id`,
        [listId, userId]
    );

    if (result.rows.length === 0) {
        return { notFound: true };
    }

    return { deleted: true };
}

// Päivitetään listan kuvaus. Muokata saa listan omistaja tai ryhmän listan kohdalla ryhmän jäsen.
export async function updateList({ listId, userId, description }) {
  const result = await pool.query(
    `UPDATE lists
      SET description = $3
      WHERE id = $1
      AND (
        user_id = $2
        OR EXISTS (
          SELECT 1
          FROM group_members
          WHERE group_members.group_id = lists.group_id
          AND group_members.user_id = $2
        )
      )
      RETURNING *`,
    [listId, userId, description]
  );

  if (result.rows.length === 0) {
    return { notFound: true };
  }

  return { list: result.rows[0] };
}

// Haetaan julkinen lista ja sen elokuvat
export async function getList(listId) {

  // Haetaan listan tiedot vain, jos lista on julkinen
  const listResult = await pool.query(
    `SELECT id, name, description, type, visibility, user_id
     FROM lists
     WHERE id = $1
     AND visibility = 'public'`,
    [listId]
  );

  // Tarkistetaan, löytyikö julkinen lista
  if (listResult.rows.length === 0) {
    return null;
  }

  const list = listResult.rows[0];

  // Haetaan listaan kuuluvat elokuvat
  const movies = await getListMovies({
    listId,
    userId: list.user_id
  });

  // Palautetaan listan tiedot ja elokuvat
  return {
    list,
    movies: movies.movies
  };
}

// Elokuvan poistaminen listalta
export async function movieDelete({ listId, movieId, userId = null }) {

    // Haetaan listan tiedot
    const listResult = await pool.query(
        `SELECT id, visibility, user_id, group_id
         FROM lists
         WHERE id = $1`,
        [listId]
    );

    if (listResult.rows.length === 0) {
        return { notFound: true };
    }

    const list = listResult.rows[0];

    // Yksityiseltä listalta saa poistaa vain omistaja
    if (
        list.visibility === 'private' &&
        String(list.user_id) !== String(userId)
    ) {
        return { forbidden: true };
    }

    // Julkiselta listalta saa poistaa elokuvia vain omistaja
    if (
        list.visibility === 'public' &&
        String(list.user_id) !== String(userId)
    ) {
        return { forbidden: true };
    }

    // Ryhmälistalta saa poistaa vain ryhmän jäsen
    if (list.visibility === 'group') {
        const memberResult = await pool.query(
            `SELECT 1
            FROM group_members
            WHERE group_id = $1
            AND user_id = $2`,
            [list.group_id, userId]
        );

        if (memberResult.rows.length === 0) {
            return { forbidden: true };
        }
    }

    // Dallitaan vain tunnetut listatyypit
    if (
        list.visibility !== 'public' &&
        list.visibility !== 'private' &&
        list.visibility !== 'group'
    ) {
        return { forbidden: true }; 
    }

    // Poistetaan elokuva listalta TMDB-tunnisteen perusteella
    const result = await pool.query(
        `DELETE FROM list_items
         USING movies
         WHERE list_items.list_id = $1
         AND list_items.movie_id = movies.id
         AND movies.tmdb_id = $2
         RETURNING list_items.movie_id`,
        [listId, movieId]
    );

    if (result.rows.length === 0) {
        return { movieNotFound: true };
    }

    return { deleted: true };
}
