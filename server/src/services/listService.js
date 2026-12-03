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