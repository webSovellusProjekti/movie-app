// Vastaanottaa listoihin liittyvät HTTP-pyynnöt
// Tietokantavirheet välittyvät keskitetylle virheenkäsittelijälle (app.js)

import { createList, getUserLists, movieAddition, getListMovies, deleteList, getPublicList, getGroupLists } from '../services/listService.js';
import { getGroupForUser, listGroupsForUser } from '../services/groupService.js';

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

 // Luo uuden listan ryhmälle
export async function createGroupList(req, res) {
    const groupId = Number(req.params.id);
    const { name } = req.body;
    const userId = req.session.user.id;

    // Tarkistetaan ryhmän tunniste
    if (!Number.isInteger(groupId) || groupId <= 0) {
        return res.status(400).json({
            error: 'Virheellinen ryhmän tunniste.'
        });
    }

    // Tarkistetaan listan nimi
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 100) {
        return res.status(400).json({
            error: 'Listan nimi on virheellinen.'
        });
    }

    try {
        // Haetaan ryhmän tiedot ja tarkistetaan jäsenyys
        const group = await getGroupForUser(groupId, userId);

        if (!group) {
            return res.status(404).json({
                error: 'Ryhmää ei löydy.'
            });
        }

        if (!group.is_member) {
            return res.status(403).json({
                error: 'Vain ryhmän jäsenet voivat luoda listoja.'
            });
        }

        // Luodaan ryhmälle uusi lista
        const newList = await createList({
            name: name.trim(),
            type: 'group',
            visibility: 'group',
            groupId
        });

        return res.status(201).json({
            message: 'Lista luotu onnistuneesti.',
            list: newList
        });

    } catch (error) {
        console.error('Ryhmän listan luominen epäonnistui:', error);

        return res.status(500).json({
            error: 'Listan luominen epäonnistui.'
        });
    }
}


 // Haetaan ryhmän listat
export async function getGroupListsController(req, res) {
    const userId = req.session.user.id;

    try {
        // Haetaan käyttäjän ryhmät
        const groups = await listGroupsForUser(userId);

        // Otetaan mukaan vain ryhmät, joiden jäsen käyttäjä on
        const memberGroups = groups.filter(group => group.is_member);

        // Haetaan jokaisen ryhmän listat
        const groupLists = await Promise.all(
            memberGroups.map(async (group) => {
                const lists = await getGroupLists({
                    groupId: group.id,
                    userId
                });

                // Lisätään ryhmän nimi jokaiselle listalle
                return lists.map(list => ({
                    ...list,
                    group_name: group.name
                }));
            })
        );

        // Yhdistetään kaikkien ryhmien listat yhdeksi taulukoksi
        const lists = groupLists.flat();

        return res.status(200).json({ lists });

    } catch (error) {
        console.error('Ryhmän listojen haku epäonnistui:', error);

        return res.status(500).json({
            error: 'Ryhmän listojen hakeminen epäonnistui.'
        });
    }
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

// Jaetun listan hakeminen
export async function sharedList(req, res) {
  const { id } = req.params;

  // Tarkistetaan listan tunniste
  if (!/^\d+$/.test(id)) {
    return res.status(404).json({
      error: 'Listaa ei löytynyt.'
    });
  }

  // Haetaan vain julkinen lista
  const result = await getPublicList(id);

  // Listaa ei löydy tai se ei ole julkinen
  if (!result) {
    return res.status(404).json({
      error: 'Julkista listaa ei löytynyt.'
    });
  }

  return res.status(200).json({
    list: result.list,
    movies: result.movies
  });
}
