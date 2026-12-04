// Vastaanottaa listoihin liittyvät HTTP-pyynnöt
// Tietokantavirheet välittyvät keskitetylle virheenkäsittelijälle (app.js)

import { createList, getUserLists, movieAddition, getListMovies, deleteList } from '../services/listService.js';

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


// Elokuvan lisääminen
export async function addition(req, res) {
  const { id } = req.params;
  const { movieId } = req.body;

  // Tarkistetaan, että listan tunniste on numero
  if (!/^\d+$/.test(id)) {
    return res.status(404).json({
      error: 'Virheellinen listan tunniste.'
    });
  }

  // Tarkistetaan elokuvan tunniste
  if (!movieId || !/^\d+$/.test(String(movieId))) {
    return res.status(400).json({
      error: 'Elokuvan tunniste puuttuu.'
    });
  }

  const result = await movieAddition({
    listId: id,
    movieId,
    userId: req.session.user.id
  });

  // Listaa ei ole tai se on yksityinen
  if (result.notFound) {
    return res.status(404).json({
      error: 'Listaa ei löytynyt.'
    });
  }

  // Elokuva on jo listalla
  if (result.alreadyAdded) {
    return res.status(409).json({
      error: 'Elokuva on lisätty listalle.'
    });
  }

  return res.status(201).json({
    message: 'Elokuva lisättiin listalle.'
  });
}

// Haetaan listan elokuvat
export async function movies(req, res) {
  const { id } = req.params;

  if (!/^\d+$/.test(id)) {
    return res.status(404).json({
      error: 'Virheellinen listan tunniste.'
    });
  }

  const result = await getListMovies({
    listId: id,
    userId: req.session.user.id
  });

  if (result.notFound) {
    return res.status(404).json({
      error: 'Listaa ei löytynyt.'
    });
  }

  return res.status(200).json({
    movies: result.movies
  });
}

// Listan poistaminen
export async function remove(req, res) {
  const { id } = req.params;

  if (!/^\d+$/.test(id)) {
    return res.status(404).json({ error: 'Listaa ei löytynyt.' });
  }

  const result = await deleteList({
    listId: id,
    userId: req.session.user.id
  });

  if (result.notFound) {
    return res.status(404).json({ error: 'Listaa ei löytynyt.' });
  }

  return res.status(200).json({ message: 'Lista poistettu.' });
}
