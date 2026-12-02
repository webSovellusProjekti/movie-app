// Vastaanottaa listoihin liittyvät HTTP-pyynnöt
// Tietokantavirheet välittyvät keskitetylle virheenkäsittelijälle (app.js)

import { createList, getUserLists } from '../services/listService.js';

const VISIBILITIES = ['public', 'private'];

// Listan luonti
export async function create(req, res) {
  const { name, description, visibility = 'public' } = req.body;

  // Nimi on pakollinen
  if (typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({
      error: 'Listan nimi on pakollinen.'
    });
  }

  // Nimi saa olla enintään 100 merkkiä
  if (name.trim().length > 100) {
    return res.status(400).json({
      error: 'Listan nimi saa olla enintään 100 merkkiä.'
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

  const list = await createList({
    name: name.trim(),
    type: 'custom',
    visibility,
    userId: req.session.user.id
  });

  return res.status(201).json({ list });
}

// Listojen haku kirjautuneelle käyttäjälle
export async function list(req, res) {
  const lists = await getUserLists(req.session.user.id);

  return res.status(200).json({ lists });
}