import { Router } from 'express';
import { getHotelById, listHotels } from '../controllers/hotelController.js';

const router = Router();

router.get('/', listHotels);
router.get('/:id', getHotelById);

export default router;
