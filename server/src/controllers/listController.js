import { getUserLists } from '../services/listService.js'

//Haetaan listat
export default async function Lists(req, res, next) {
    try {
        const Lists = await getUserLists(req.session.user.id)
        res.json({ Lists })
    } catch (error){
        next(error)
    }
}
