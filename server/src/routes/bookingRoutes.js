import { Router } from 'express';
import {
  cancelBooking,
  createBooking,
  getMyBookings,
  updateBooking
} from '../controllers/bookingController.js';
import { protect } from '../middleware/auth.js';

const router = Router();

router.use(protect);
router.get('/my', getMyBookings);
router.post('/', createBooking);
router.patch('/:id', updateBooking);
router.post('/:id/cancel', cancelBooking);

export default router;
