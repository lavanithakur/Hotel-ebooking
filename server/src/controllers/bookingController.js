import Hotel from '../models/Hotel.js';
import Booking from '../models/Booking.js';
import Review from '../models/Review.js';
import {
  calculateBookingPricing,
  calculateNights,
  generateBookingReference,
  getOverlappingBookingCount,
  getTodayUtc,
  parseUtcDate,
  syncCompletedBookings,
  withRoomLock
} from '../utils/bookingUtils.js';

export async function createBooking(req, res, next) {
  try {
    const { hotelId, roomTypeId, checkIn, checkOut, guests, specialRequests } = req.body;

    if (!hotelId || !roomTypeId || !checkIn || !checkOut) {
      return res
        .status(400)
        .json({ message: 'Hotel, room type, check-in, and check-out dates are required' });
    }

    const checkInDate = parseUtcDate(checkIn);
    const checkOutDate = parseUtcDate(checkOut);
    if (!checkInDate || !checkOutDate) {
      return res.status(400).json({ message: 'Invalid check-in or check-out date format' });
    }

    const todayUtc = getTodayUtc();
    if (checkInDate < todayUtc) {
      return res.status(400).json({ message: 'Check-in date cannot be in the past' });
    }

    const nights = calculateNights(checkInDate, checkOutDate);
    if (nights < 1 || nights > 60) {
      return res
        .status(400)
        .json({ message: 'Stay length must be between 1 and 60 nights' });
    }

    const guestCount = Number(guests || 1);
    if (!Number.isInteger(guestCount) || guestCount < 1) {
      return res.status(400).json({ message: 'Guest count must be at least 1' });
    }

    const hotel = await Hotel.findById(hotelId);
    if (!hotel) {
      return res.status(404).json({ message: 'Selected hotel does not exist' });
    }

    const roomType = hotel.roomTypes.find((r) => String(r._id) === String(roomTypeId));
    if (!roomType) {
      return res.status(404).json({ message: 'Selected room type does not exist' });
    }

    if (guestCount > roomType.maxGuests) {
      return res.status(400).json({
        message: `${roomType.name} accommodates at most ${roomType.maxGuests} guests`
      });
    }

    const lockKey = `${hotel._id}:${roomType._id}`;
    const booking = await withRoomLock(lockKey, async () => {
      const overlappingCount = await getOverlappingBookingCount({
        hotelId: hotel._id,
        roomTypeId: roomType._id,
        checkIn: checkInDate,
        checkOut: checkOutDate
      });

      if (overlappingCount >= roomType.totalRooms) {
        const err = new Error(
          `${roomType.name} has no available inventory for the selected dates`
        );
        err.statusCode = 409;
        throw err;
      }

      const pricing = calculateBookingPricing(roomType, hotel, nights);

      return Booking.create({
        bookingReference: generateBookingReference(),
        user: req.user._id,
        hotel: hotel._id,
        roomTypeId: roomType._id,
        roomTypeName: roomType.name,
        checkIn: checkInDate,
        checkOut: checkOutDate,
        nights,
        guests: guestCount,
        specialRequests: String(specialRequests || '').trim(),
        pricing,
        status: 'confirmed'
      });
    });

    const populated = await Booking.findByIdPopulatedForGuest(booking._id);
    return res.status(201).json({ booking: populated });
  } catch (error) {
    next(error);
  }
}

export async function getMyBookings(req, res, next) {
  try {
    await syncCompletedBookings({ user: req.user._id });

    const bookings = await Booking.findByUserPopulated(req.user._id);
    const bookingIds = bookings.map((item) => item._id);
    const existingReviews = await Review.findByBookingIds(bookingIds);
    const reviewByBookingId = new Map(existingReviews.map((r) => [String(r.booking), r]));

    const enriched = bookings.map((booking) => ({
      ...booking,
      review: reviewByBookingId.get(String(booking._id)) || null
    }));

    return res.json({ bookings: enriched });
  } catch (error) {
    next(error);
  }
}

export async function updateBooking(req, res, next) {
  try {
    const existingBooking = await Booking.findOneByUser({
      id: req.params.id,
      userId: req.user._id
    });

    if (!existingBooking) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    if (existingBooking.status !== 'confirmed') {
      return res
        .status(400)
        .json({ message: 'Only confirmed bookings can be modified' });
    }

    const hotel = await Hotel.findById(existingBooking.hotel);
    if (!hotel) {
      return res.status(404).json({ message: 'Associated hotel property not found' });
    }

    const nextRoomTypeId = req.body.roomTypeId || existingBooking.roomTypeId;
    const roomType = hotel.roomTypes.find((r) => String(r._id) === String(nextRoomTypeId));
    if (!roomType) {
      return res.status(404).json({ message: 'Selected room type does not exist' });
    }

    const nextCheckIn = req.body.checkIn
      ? parseUtcDate(req.body.checkIn)
      : parseUtcDate(existingBooking.checkIn);
    const nextCheckOut = req.body.checkOut
      ? parseUtcDate(req.body.checkOut)
      : parseUtcDate(existingBooking.checkOut);

    if (!nextCheckIn || !nextCheckOut) {
      return res.status(400).json({ message: 'Invalid check-in or check-out date' });
    }

    const todayUtc = getTodayUtc();
    if (nextCheckIn < todayUtc) {
      return res.status(400).json({ message: 'Modified check-in date cannot be in the past' });
    }

    const nights = calculateNights(nextCheckIn, nextCheckOut);
    if (nights < 1 || nights > 60) {
      return res.status(400).json({ message: 'Stay length must be between 1 and 60 nights' });
    }

    const nextGuests =
      req.body.guests !== undefined ? Number(req.body.guests) : existingBooking.guests;
    if (!Number.isInteger(nextGuests) || nextGuests < 1) {
      return res.status(400).json({ message: 'Guest count must be at least 1' });
    }

    if (nextGuests > roomType.maxGuests) {
      return res.status(400).json({
        message: `${roomType.name} accommodates at most ${roomType.maxGuests} guests`
      });
    }

    const lockKey = `${hotel._id}:${roomType._id}`;
    const updated = await withRoomLock(lockKey, async () => {
      const overlappingCount = await getOverlappingBookingCount({
        hotelId: hotel._id,
        roomTypeId: roomType._id,
        checkIn: nextCheckIn,
        checkOut: nextCheckOut,
        excludeBookingId: existingBooking._id
      });

      if (overlappingCount >= roomType.totalRooms) {
        const err = new Error(
          `${roomType.name} is unavailable for the updated dates`
        );
        err.statusCode = 409;
        throw err;
      }

      const pricing = calculateBookingPricing(roomType, hotel, nights);

      return Booking.updateDetails(existingBooking._id, {
        roomTypeId: roomType._id,
        roomTypeName: roomType.name,
        checkIn: nextCheckIn,
        checkOut: nextCheckOut,
        nights,
        guests: nextGuests,
        specialRequests:
          req.body.specialRequests !== undefined
            ? String(req.body.specialRequests).trim()
            : existingBooking.specialRequests,
        pricing
      });
    });

    const populated = await Booking.findByIdPopulatedForGuest(updated._id);
    return res.json({ booking: populated });
  } catch (error) {
    next(error);
  }
}

export async function cancelBooking(req, res, next) {
  try {
    const booking = await Booking.findOneByUser({
      id: req.params.id,
      userId: req.user._id
    });

    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    if (booking.status === 'cancelled') {
      return res.status(400).json({ message: 'Booking is already cancelled' });
    }

    if (booking.status === 'completed') {
      return res.status(400).json({ message: 'Completed bookings cannot be cancelled' });
    }

    await Booking.updateStatus(booking._id, 'cancelled', new Date());
    const populated = await Booking.findByIdPopulatedForGuest(booking._id);
    return res.json({ booking: populated });
  } catch (error) {
    next(error);
  }
}
