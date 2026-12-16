import Booking from '../models/Booking.js';
import Hotel from '../models/Hotel.js';
import Review from '../models/Review.js';
import { syncCompletedBookings } from '../utils/bookingUtils.js';

async function recalculateHotelRating(hotelId) {
  const stats = await Review.aggregate([
    { $match: { hotel: hotelId } },
    {
      $group: {
        _id: '$hotel',
        avgRating: { $avg: '$rating' },
        count: { $sum: 1 }
      }
    }
  ]);

  if (stats.length > 0) {
    await Hotel.findByIdAndUpdate(hotelId, {
      ratingAverage: Math.round(stats[0].avgRating * 10) / 10,
      reviewCount: stats[0].count
    });
    return {
      ratingAverage: Math.round(stats[0].avgRating * 10) / 10,
      reviewCount: stats[0].count
    };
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
      const booking = await Booking.findOne({
        _id: bookingId,
        user: req.user._id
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
      const hotelExists = await Hotel.exists({ _id: targetHotelId });
      if (!hotelExists) {
        return res.status(404).json({ message: 'Hotel property not found' });
      }

      await syncCompletedBookings({ hotel: targetHotelId, user: req.user._id });
      verifiedBooking = await Booking.findOne({
        hotel: targetHotelId,
        user: req.user._id,
        status: 'completed'
      });
    }

    const existingForHotel = await Review.findOne({
      hotel: targetHotelId,
      user: req.user._id
    });

    if (existingForHotel) {
      return res
        .status(409)
        .json({ message: 'You have already submitted a rating for this property' });
    }

    const reviewPayload = {
      hotel: targetHotelId,
      user: req.user._id,
      verifiedStay: Boolean(verifiedBooking),
      rating: numericRating,
      title: String(title).trim(),
      comment: String(comment).trim()
    };

    if (verifiedBooking) {
      reviewPayload.booking = verifiedBooking._id;
    }

    const review = await Review.create(reviewPayload);

    const ratingSummary = await recalculateHotelRating(review.hotel);
    const populated = await Review.findById(review._id).populate('user', 'name').lean();

    return res.status(201).json({ review: populated, ratingSummary });
  } catch (error) {
    next(error);
  }
}

export async function getHotelReviews(req, res, next) {
  try {
    const reviews = await Review.find({ hotel: req.params.hotelId })
      .populate('user', 'name')
      .sort({ createdAt: -1 })
      .lean();
    return res.json({ reviews });
  } catch (error) {
    next(error);
  }
}
