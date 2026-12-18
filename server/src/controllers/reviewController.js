import Booking from '../models/Booking.js';
import Hotel from '../models/Hotel.js';
import Review from '../models/Review.js';
import { syncCompletedBookings } from '../utils/bookingUtils.js';

async function recalculateHotelRating(hotelId) {
  const stats = await Review.getStatsForHotel(hotelId);
  if (stats && stats.count > 0) {
    const summary = {
      ratingAverage: Math.round(stats.avg_rating * 10) / 10,
      reviewCount: stats.count
    };
    await Hotel.updateRating(hotelId, summary);
    return summary;
  }

  return { ratingAverage: 0, reviewCount: 0 };
}

export async function createReview(req, res, next) {
  try {
    const { bookingId, hotelId, rating, title, comment } = req.body;

    if ((!bookingId && !hotelId) || !rating || !title || !comment) {
      return res
        .status(400)
        .json({ message: 'Rating, title, comment, and property or booking reference are required' });
    }

    const numericRating = Number(rating);
    if (!Number.isInteger(numericRating) || numericRating < 1 || numericRating > 5) {
      return res.status(400).json({ message: 'Rating must be an integer between 1 and 5' });
    }

    let targetHotelId = hotelId;
    let verifiedBooking = null;

    if (bookingId) {
      await syncCompletedBookings({ _id: bookingId, user: req.user._id });
      const booking = await Booking.findOneByUser({
        id: bookingId,
        userId: req.user._id
      });

      if (!booking) {
        return res.status(404).json({ message: 'Booking not found for your account' });
      }

      if (booking.status !== 'completed') {
        return res.status(403).json({
          message: 'Stay booking reviews require completed status'
        });
      }

      targetHotelId = booking.hotel;
      verifiedBooking = booking;
    } else {
      const hotelExists = await Hotel.exists(targetHotelId);
      if (!hotelExists) {
        return res.status(404).json({ message: 'Hotel property not found' });
      }

      await syncCompletedBookings({ hotel: targetHotelId, user: req.user._id });
      verifiedBooking = await Booking.findOneByUser({
        hotelId: targetHotelId,
        userId: req.user._id,
        status: 'completed'
      });
    }

    const existingForHotel = await Review.findOneByHotelAndUser(targetHotelId, req.user._id);
    if (existingForHotel) {
      return res
        .status(409)
        .json({ message: 'You have already submitted a rating for this property' });
    }

    const review = await Review.create({
      hotel: targetHotelId,
      user: req.user._id,
      booking: verifiedBooking ? verifiedBooking._id : null,
      verifiedStay: Boolean(verifiedBooking),
      rating: numericRating,
      title: String(title).trim(),
      comment: String(comment).trim()
    });

    const ratingSummary = await recalculateHotelRating(review.hotel);
    const populated = await Review.findByIdPopulated(review._id);

    return res.status(201).json({ review: populated, ratingSummary });
  } catch (error) {
    next(error);
  }
}

export async function getHotelReviews(req, res, next) {
  try {
    const reviews = await Review.findByHotelPopulated(req.params.hotelId);
    return res.json({ reviews });
  } catch (error) {
    next(error);
  }
}
