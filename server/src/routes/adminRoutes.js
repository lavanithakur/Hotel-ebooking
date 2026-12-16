import { Router } from 'express';
import {
  createHotel,
  deleteHotel,
  getAdminOverview,
  listAdminBookings,
  listAdminHotels,
  updateAdminBookingStatus,
  updateHotel,
  uploadImage
} from '../controllers/adminController.js';
import { protect, requireAdmin } from '../middleware/auth.js';

const router = Router();

router.use(protect, requireAdmin);

router.post('/upload', uploadImage);
router.get('/overview', getAdminOverview);
router.get('/hotels', listAdminHotels);
router.post('/hotels', createHotel);
router.put('/hotels/:id', updateHotel);
router.delete('/hotels/:id', deleteHotel);
router.get('/bookings', listAdminBookings);
router.patch('/bookings/:id/status', updateAdminBookingStatus);

export default router;
