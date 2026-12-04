// Vastaanottaa ryhmiin liittyvät HTTP-pyynnöt
// Tietokantavirheet välittyvät keskitetylle virheenkäsittelijälle (app.js)
import { createGroup, listGroupsForUser, getGroupForUser, leaveGroup, joinGroup, createInviteToken, getGroupByInvite, requestJoinByInvite, listJoinRequests, decideJoinRequest } from '../services/groupService.js';

const VISIBILITIES = ['public', 'private'];

// Ryhmän luonti
export async function create(req, res) {
  const { name, description, visibility = 'public' } = req.body;

  // Nimi on pakollinen
  if (typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({
      error: 'Ryhmän nimi on pakollinen.'
    });
  }

  // Nimi saa olla enintään 100 merkkiä (tietokannan raja)
  if (name.trim().length > 100) {
    return res.status(400).json({
      error: 'Ryhmän nimi saa olla enintään 100 merkkiä.'
    });
  }

  // Kuvaus on vapaaehtoinen, mutta jos se annetaan, sen pitää olla teksti
  if (description !== undefined && description !== null && typeof description !== 'string') {
    return res.status(400).json({
      error: 'Kuvauksen pitää olla teksti.'
    });
  }

  // Näkyvyys: public tai private
  if (!VISIBILITIES.includes(visibility)) {
    return res.status(400).json({
      error: 'Näkyvyyden pitää olla public tai private.'
    });
  }

  const group = await createGroup({
    name: name.trim(),
    description: description?.trim() || null,
    visibility,
    userId: req.session.user.id
  });

  return res.status(201).json({ group });
}

// Ryhmien listaus kirjautuneelle käyttäjälle
export async function list(req, res) {
  const groups = await listGroupsForUser(req.session.user.id);

  return res.status(200).json({ groups });
}

// Yhden ryhmän tiedot kirjautuneelle käyttäjälle
export async function show(req, res) {
  const { id } = req.params;

  // Vain numeromuotoinen tunniste hyväksytään
  if (!/^\d+$/.test(id)) { // Tarkistaa onko id pelkkä numero
    return res.status(404).json({
      error: 'Virheellinen ryhmän tunniste.'
    });
  }

  const group = await getGroupForUser(id, req.session.user.id);

  // Ryhmää ei ole tai käyttäjä ei saa nähdä sitä
  if (!group) {
    return res.status(404).json({
      error: 'Ryhmää ei löytynyt.'
    });
  }

  return res.status(200).json({ group });
}

// Ryhmästä poistuminen
export async function leave(req, res) {
  const { id } = req.params;

  // Tarkistetaan, että ryhmän tunniste on numero
  if (!/^\d+$/.test(id)) {
    return res.status(404).json({
      error: 'Virheellinen ryhmän tunniste.'
    });
  }

  const result = await leaveGroup({
    groupId: id,
    userId: req.session.user.id
  });

  // Käyttäjä ei ole ryhmän jäsen
  if (result.notMember) {
    return res.status(404).json({
      error: 'Et ole ryhmän jäsen.'
    });
  }

  // Ylläpitäjän poistuessa koko ryhmä poistetaan
  if (result.deleted) {
    return res.status(200).json({
      message: 'Ryhmä poistettu.'
    });
  }

  // Tavallinen jäsen poistui ryhmästä
  return res.status(200).json({
    message: 'Poistuit ryhmästä.'
  });
}

// Liittyminen julkiseen ryhmään
export async function join(req, res) {
  const { id } = req.params;

  // Tarkistetaan, että ryhmän tunniste on numero
  if (!/^\d+$/.test(id)) {
    return res.status(404).json({
      error: 'Virheellinen ryhmän tunniste.'
    });
  }

  const result = await joinGroup({
    groupId: id,
    userId: req.session.user.id
  });

  // Ryhmää ei ole tai se on yksityinen
  if (result.notFound) {
    return res.status(404).json({
      error: 'Ryhmää ei löytynyt.'
    });
  }

  // Käyttäjä on jo jäsen
  if (result.alreadyMember) {
    return res.status(409).json({
      error: 'Olet jo ryhmän jäsen.'
    });
  }

  return res.status(201).json({
    message: 'Liityit ryhmään.'
  });
}

// Luo tai nollaa yksityisen ryhmän kutsulinkin tunnisteen (vain  ylläpitäjä)
export async function invite(req, res) {
  const { id } = req.params;

  if (!/^\d+$/.test(id)) {
    return res.status(404).json({
      error: 'Virheellinen ryhmän tunniste.'
    });
  }

  const result = await createInviteToken({
    groupId: id,
    userId: req.session.user.id
  });

  // Ryhmää ei ole, se ei ole yksityinen tai käyttäjä ei ole ylläpitäjä
  if (result.notFound) {
    return res.status(404).json({
      error: 'Ryhmää ei löytynyt.'
    });
  }

  return res.status(201).json({ token: result.token });
}

// Avaa kutsulinkin: palauttaa vain ryhmän nimen
export async function openInvite(req, res) {
  const { token } = req.params;

  // Tunniste on 48 merkkiä heksadesimaalia
  if (!/^[0-9a-f]{48}$/.test(token)) {
    return res.status(404).json({
      error: 'Kutsua ei löytynyt.'
    });
  }

  const group = await getGroupByInvite(token);

  if (!group) {
    return res.status(404).json({
      error: 'Kutsua ei löytynyt.'
    });
  }

  return res.status(200).json({ group: { name: group.name } });
}

// Liittymispyyntö kutsulinkin kautta
export async function requestJoin(req, res) {
  const { token } = req.params;

  // Tunniste on 48 merkkiä heksadesimaalina
  if (!/^[0-9a-f]{48}$/.test(token)) {
    return res.status(404).json({ error: 'Kutsua ei löytynyt.' });
  }

  const result = await requestJoinByInvite({
    token,
    userId: req.session.user.id
  });

  if (result.notFound) {
    return res.status(404).json({ error: 'Kutsua ei löytynyt.' });
  }

  if (result.alreadyMember) {
    return res.status(409).json({ error: 'Olet jo ryhmän jäsen.' });
  }

  if (result.alreadyRequested) {
    return res.status(409).json({ error: 'Olet jo lähettänyt liittymispyynnön.' });
  }

  return res.status(201).json({ message: 'Liittymispyyntö lähetetty.' });
}

// Ryhmän odottavat liittymispyynnöt (vain ylläpitäjä)
export async function requests(req, res) {
  const { id } = req.params;

  if (!/^\d+$/.test(id)) {
    return res.status(404).json({ error: 'Ryhmää ei löytynyt.' });
  }

  const list = await listJoinRequests({
    groupId: id,
    userId: req.session.user.id
  });

  if (list === null) {
    return res.status(404).json({ error: 'Ryhmää ei löytynyt.' });
  }

  return res.status(200).json({ requests: list });
}


// Yhteinen toteutus hyväksynnälle ja hylkäykselle (vain ylläpitäjä)
async function decide(req, res, approve) {
  const { id, userId } = req.params;

  if (!/^\d+$/.test(id) || !/^\d+$/.test(userId)) {
    return res.status(404).json({ error: 'Ryhmää ei löytynyt.' });
  }

  const result = await decideJoinRequest({
    groupId: id,
    adminId: req.session.user.id,
    targetUserId: userId,
    approve
  });

  if (result === 'notFound') {
    return res.status(404).json({ error: 'Ryhmää ei löytynyt.' });
  }

  if (result === 'noRequest') {
    return res.status(404).json({ error: 'Liittymispyyntöä ei löytynyt.' });
  }

  return res.status(200).json({
    message: approve ? 'Liittymispyyntö hyväksytty.' : 'Liittymispyyntö hylätty.'
  });
}

export function approveRequest(req, res) {
  return decide(req, res, true);
}

export function rejectRequest(req, res) {
  return decide(req, res, false);
}
