// Vastaa ryhmien tietokantatoiminnoista
import { pool } from '../db.js';
import crypto from 'node:crypto';

// Luo ryhmän ja lisää luojan ryhmän ylläpitäjäksi samassa transaktiossa
export async function createGroup({ name, description, visibility, userId }) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    // Luodaan ryhmä
    const groupResult = await client.query(
      `INSERT INTO groups (name, description, visibility, created_by)
      VALUES ($1, $2, $3, $4)
      RETURNING id, name, description, visibility, created_by, created_at`,
      [name, description, visibility, userId]
    );

    const group = groupResult.rows[0];
    // Ryhmän luojasta tehdään ryhmän ylläpitäjä
    await client.query(
      `INSERT INTO group_members (group_id, user_id, role)
      VALUES ($1, $2, 'admin')`,
      [group.id, userId]
    );

    await client.query('COMMIT');

    return group;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// Ryhmästä poistuminen
export async function leaveGroup({ groupId, userId }) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Lukitaan ryhmä transaktion ajaksi
    await client.query(
      `SELECT id
      FROM groups
      WHERE id = $1
      FOR UPDATE`,
      [groupId]
    );

    // Tarkistetaan käyttäjän rooli ryhmässä
    const memberResult = await client.query(
      `SELECT role
       FROM group_members
       WHERE group_id = $1 AND user_id = $2`,
      [groupId, userId]
    );

    // Käyttäjä ei ole ryhmän jäsen
    if (memberResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return { notMember: true };
    }

    // Jos käyttäjä on ylläpitäjä, poistetaan koko ryhmä
    if (memberResult.rows[0].role === 'admin') {

      // Etsitään uusi ylläpitäjä käyttäjänimen perusteella aakkosjärjestyksessä
      const nextAdmin = await client.query(
        `SELECT gm.user_id
        FROM group_members gm
        JOIN users u ON u.id = gm.user_id
        WHERE gm.group_id = $1
          AND gm.user_id != $2
        ORDER BY LOWER(u.username), gm.joined_at, gm.user_id
        LIMIT 1
        FOR UPDATE OF gm
        `,
        [groupId, userId]
      )

      // Jos ryhmässä on muita jäseniä
      if (nextAdmin.rows.length > 0) {
        const newAdminId = nextAdmin.rows[0].user_id

        // Siirretään ylläpitäjän rooli toiselle jäsenelle
        await client.query(
          `UPDATE group_members
          SET role = 'admin'
          WHERE group_id = $1 AND user_id = $2
          `,
          [groupId, newAdminId]
        );

        // Poistetaan entinen ylläpitäjä ryhmästä
        await client.query(
          `DELETE FROM group_members
          WHERE group_id = $1 AND user_id = $2`,
          [groupId, userId]
        );

        await client.query('COMMIT');

        return {
          deleted: false,
          adminTransferred: true,
          newAdminId
        };
      }

      // Jos muita jäseniä ei ole, poistetaan koko ryhmä
      await client.query(
        `DELETE FROM groups
         WHERE id = $1`,
        [groupId]
      );

      await client.query('COMMIT');
      return { deleted: true };
    }

    // Tavallinen jäsen poistuu ryhmästä
    await client.query(
      `DELETE FROM group_members
       WHERE group_id = $1 AND user_id = $2`,
      [groupId, userId]
    );

    await client.query('COMMIT');
    return { deleted: false };

  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// Hakee ryhmät, jotka käyttäjä saa nähdä:
// Kaikki julkiset ryhmät ja ne yksityiset ryhmät, joiden jäsen käyttäjä on
export async function listGroupsForUser(userId) {
  const result = await pool.query(
    `SELECT g.id, g.name, g.description, g.visibility, g.created_at,
    (SELECT COUNT(*) FROM group_members gm
    WHERE gm.group_id = g.id)::int AS member_count,
    EXISTS (SELECT 1 FROM group_members gm
    WHERE gm.group_id = g.id AND gm.user_id = $1) AS is_member
    FROM groups g
    WHERE g.visibility = 'public'
    OR EXISTS (SELECT 1 FROM group_members gm
    WHERE gm.group_id = g.id AND gm.user_id = $1)
    ORDER BY g.created_at DESC`,
    [userId]
  );

  return result.rows;
}

// Hakee yhden ryhmän tiedot käyttäjälle, tai null jos ryhmää ei role
// tai käyttäjä ei saa nähdä sitä (yksityinen ryhmä, jonka jäsen hän ei ole)
export async function getGroupForUser(groupId, userId) {
  const groupResult = await pool.query(
    `SELECT g.id,
            g.name,
            g.description,
            g.visibility,
            g.created_at,
            (SELECT COUNT(*) FROM group_members gm
              WHERE gm.group_id = g.id)::int AS member_count,
            (SELECT gm.role FROM group_members gm
              WHERE gm.group_id = g.id AND gm.user_id = $2) AS my_role
    FROM groups g
    WHERE g.id = $1
      AND (g.visibility = 'public'
            OR EXISTS (SELECT 1 FROM group_members gm
                        WHERE gm.group_id = g.id AND gm.user_id = $2))`,
    [groupId, userId]
  );

  const group = groupResult.rows[0];

  if (!group) {
    return null;
  }

  group.is_member = group.my_role !== null;
  delete group.my_role;

  // Jäsenlista vain jäsenille, sähköpostia ei palauteta
  if (group.is_member) {
    const membersResult = await pool.query(
      `SELECT u.id, u.username, gm.role, gm.joined_at
      FROM group_members gm
      JOIN users u ON u.id = gm.user_id
      WHERE gm.group_id = $1
      ORDER BY gm.joined_at`,
      [groupId]
    );

    group.members = membersResult.rows;
  }

  return group;
}

// Liittyy julkiseen ryhmään jäseneksi.
// Palauttaa { notFound: true }, jos ryhmää ei ole tai se on yksityinen,
// ja { alreadyMember: true }, jos käyttäjä on jo jäsen.
export async function joinGroup({ groupId, userId }) {
  const groupResult = await pool.query(
    `SELECT id FROM groups WHERE id = $1 AND visibility = 'public'`,
    [groupId]
  );

  if (groupResult.rows.length === 0) {
    return { notFound: true };
  }

  const insertResult = await pool.query(
    `INSERT INTO group_members (group_id, user_id, role)
    VALUES ($1, $2, 'member')
    ON CONFLICT(group_id, user_id) DO NOTHING
    RETURNING group_id`,
    [groupId, userId]
  );

  if (insertResult.rows.length === 0) {
    return { alreadyMember: true };
  }

  return { joined: true };
}

// Luo tai nollaa ryhmän kutsulinkin tunnisteen. Vain ryhmän ylläpitäjä (admin).
// Palauttaa { notFound: true }, jos ryhmää ei ole tai käyttäjä ei ole sen ylläpitäjä.
export async function createInviteToken({ groupId, userId }) {
  const token = crypto.randomBytes(24).toString('hex');

  const result = await pool.query(
    `UPDATE groups
    SET invite_token = $1
    WHERE id = $2
      AND visibility = 'private'
      AND EXISTS (SELECT 1 FROM group_members gm
                  WHERE gm.group_id = groups.id
                    AND gm.user_id = $3
                    AND gm.role = 'admin')
    RETURNING invite_token`,
    [token, groupId, userId]
  );

  if (result.rows.length === 0) {
    return { notFound: true };
  }

  return { token: result.rows[0].invite_token };
}

// Hakee ryhmän nimen kutsulinkin tunnisteella. Palauttaa vain nimen ja tunnisteen,
// ei jäseniä. Palauttaa null, jos tunniste ei vastaa mitään.
export async function getGroupByInvite(token) {
  const result = await pool.query(
    `SELECT id, name FROM groups
    WHERE invite_token = $1 AND visibility = 'private'`,
    [token]
  );

  return result.rows[0] ?? null;
}

// Luo liittymispyynnön kutsulinkin tunnisteella.
// Palauttaa { notFound }, { alreadyMember } tai { alreadyRequested }, muuten { requested }.
export async function requestJoinByInvite({ token, userId }) {
  const group = await getGroupByInvite(token);

  if (!group) {
    return { notFound: true };
  }

  const member = await pool.query(
    `SELECT 1 FROM group_members WHERE group_id = $1 AND user_id = $2`,
    [group.id, userId]
  );

  if (member.rows.length > 0) {
    return { alreadyMember: true };
  }

  const insert = await pool.query(
    `INSERT INTO group_join_requests (group_id, user_id, status)
    VALUES ($1, $2, 'pending')
    ON CONFLICT (group_id, user_id) DO NOTHING
    RETURNING group_id`,
    [group.id, userId]
  );

  if (insert.rows.length === 0) {
    return { alreadyRequested: true };
  }

  return { requested: true };
}

// Listaa ryhmän odottavat liittymispyynnöt. Vain ryhmän ylläpitäjä.
// Palauttaa null, jos käyttäjä ei ole ryhmän ylläpitäjä tai ryhmää ei ole.
export async function listJoinRequests({ groupId, userId }) {
  const admin = await pool.query(
    `SELECT 1 FROM group_members
    WHERE group_id = $1 AND user_id = $2 AND role = 'admin'`,
    [groupId, userId]
  );

  if (admin.rows.length === 0) {
    return null;
  }

  const result = await pool.query(
    `SELECT u.id, u.username, r.created_at
    FROM group_join_requests r
    JOIN users u ON u.id = r.user_id
    WHERE r.group_id = $1 AND r.status = 'pending'
    ORDER BY r.created_at`,
    [groupId]
  );

  return result.rows;
}

// Hyväksyy tai hylkää odottavan liittymispyynnön. Vain ryhmän ylläpitäjä.
// Palauttaa 'notFound' (ei ylläpitäjä), 'noRequest' (ei odottavaa pyyntöä) tai 'done'.
export async function decideJoinRequest({ groupId, adminId, targetUserId, approve }) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const admin = await client.query(
      `SELECT 1 FROM group_members
      WHERE group_id = $1 AND user_id = $2 AND role = 'admin'`,
      [groupId, adminId]
    );

    if (admin.rows.length === 0) {
      await client.query('ROLLBACK');
      return 'notFound';
    }

    const updated = await client.query(
      `UPDATE group_join_requests
      SET status = $3
      WHERE group_id = $1 AND user_id = $2 AND status = 'pending'`,
      [groupId, targetUserId, approve ? 'approved' : 'rejected']
    );

    if (updated.rowCount === 0) {
      await client.query('ROLLBACK');
      return 'noRequest';
    }

    if (approve) {
      await client.query(
        `INSERT INTO group_members (group_id, user_id, role)
        VALUES ($1, $2, 'member')
        ON CONFLICT DO NOTHING`,
        [groupId, targetUserId]
      );
    }

    await client.query('COMMIT');
    return 'done';
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}
