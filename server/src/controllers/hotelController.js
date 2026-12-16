import Hotel, { ALLOWED_FACILITIES } from '../models/Hotel.js';
import Booking from '../models/Booking.js';
import Review from '../models/Review.js';
import {
  calculateBookingPricing,
  calculateNights,
  getAvailabilityMapForHotel,
  parseUtcDate
} from '../utils/bookingUtils.js';

function getEffectiveNightlyPrice(hotel, price) {
  if (hotel.offer?.active && hotel.offer.discountPercent > 0) {
    return Math.round(price * (1 - hotel.offer.discountPercent / 100) * 100) / 100;
  }
  return price;
}

function calculateHaversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export async function listHotels(req, res, next) {
  try {
    const {
      city,
      checkIn: rawCheckIn,
      checkOut: rawCheckOut,
      nights: rawNights,
      minPrice,
      maxPrice,
      minRating,
      areaTier,
      guests,
      facilities,
      activeOffers,
      lat,
      lng,
      radiusKm,
      sort
    } = req.query;

    const filter = {};

    if (city && String(city).trim()) {
      const escaped = String(city).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { city: { $regex: escaped, $options: 'i' } },
        { state: { $regex: escaped, $options: 'i' } },
        { name: { $regex: escaped, $options: 'i' } },
        { address: { $regex: escaped, $options: 'i' } }
      ];
    }

    if (areaTier && ['Affordable', 'Mid-Range', 'Posh'].includes(String(areaTier))) {
      filter.areaTier = String(areaTier);
    }

    if (facilities) {
      const requested = String(facilities)
        .split(',')
        .map((item) => item.trim())
        .filter((item) => ALLOWED_FACILITIES.includes(item));
      if (requested.length > 0) {
        filter.facilities = { $all: requested };
      }
    }

    if (activeOffers === 'true') {
      filter['offer.active'] = true;
      filter['offer.discountPercent'] = { $gt: 0 };
    }

    if (minRating !== undefined && minRating !== '' && !Number.isNaN(Number(minRating))) {
      filter.ratingAverage = { $gte: Number(minRating) };
    }

    const userLat = lat !== undefined && lat !== '' ? Number(lat) : null;
    const userLng = lng !== undefined && lng !== '' ? Number(lng) : null;
    const hasCoords =
      userLat !== null &&
      userLng !== null &&
      !Number.isNaN(userLat) &&
      !Number.isNaN(userLng);
    // Strict local radius when searching near user location (defaults to 10 km, capped at 50 km)
    const maxRadius = hasCoords
      ? radiusKm !== undefined && radiusKm !== '' && !Number.isNaN(Number(radiusKm))
        ? Math.min(50, Math.max(1, Number(radiusKm)))
        : 10
      : null;

    const guestCount = guests ? Math.max(1, Number(guests)) : 1;
    const minBudget = minPrice !== undefined && minPrice !== '' ? Number(minPrice) : null;
    const maxBudget = maxPrice !== undefined && maxPrice !== '' ? Number(maxPrice) : null;

    let checkInDate = parseUtcDate(rawCheckIn);
    let checkOutDate = parseUtcDate(rawCheckOut);

    if (checkInDate && !checkOutDate && rawNights) {
      const n = Math.max(1, Math.min(60, Number(rawNights)));
      checkOutDate = new Date(checkInDate.getTime() + n * 24 * 60 * 60 * 1000);
    }

    const hasDateWindow =
      checkInDate && checkOutDate && calculateNights(checkInDate, checkOutDate) >= 1;
    const requestedNights = hasDateWindow ? calculateNights(checkInDate, checkOutDate) : null;

    const hotels = await Hotel.find(filter).lean();

    let bookingCountsByHotelRoom = new Map();
    if (hasDateWindow) {
      const overlapping = await Booking.aggregate([
        {
          $match: {
            status: { $ne: 'cancelled' },
            checkIn: { $lt: checkOutDate },
            checkOut: { $gt: checkInDate }
          }
        },
        {
          $group: {
            _id: { hotel: '$hotel', roomTypeId: '$roomTypeId' },
            count: { $sum: 1 }
          }
        }
      ]);

      bookingCountsByHotelRoom = new Map(
        overlapping.map((item) => [`${item._id.hotel}:${item._id.roomTypeId}`, item.count])
      );
    }

    const hotelIds = hotels.map((h) => h._id);
    const latestReviews = await Review.find({ hotel: { $in: hotelIds } })
      .populate('user', 'name')
      .sort({ createdAt: -1 })
      .lean();

    const latestReviewByHotel = new Map();
    for (const rev of latestReviews) {
      const key = String(rev.hotel);
      if (!latestReviewByHotel.has(key)) {
        latestReviewByHotel.set(key, {
          rating: rev.rating,
          title: rev.title,
          comment: rev.comment,
          userName: rev.user?.name || 'Guest',
          verifiedStay: Boolean(rev.verifiedStay)
        });
      }
    }

    const enriched = [];

    for (const hotel of hotels) {
      let distanceKm = null;
      if (
        hasCoords &&
        typeof hotel.coordinates?.lat === 'number' &&
        typeof hotel.coordinates?.lng === 'number'
      ) {
        distanceKm = calculateHaversineKm(
          userLat,
          userLng,
          hotel.coordinates.lat,
          hotel.coordinates.lng
        );
        if (maxRadius !== null && distanceKm > maxRadius) {
          continue;
        }
      } else if (hasCoords) {
        continue;
      }

      const matchingRooms = hotel.roomTypes.filter((room) => {
        if (room.maxGuests < guestCount) return false;
        const effectiveRate = getEffectiveNightlyPrice(hotel, room.pricePerNight);
        if (minBudget !== null && !Number.isNaN(minBudget) && effectiveRate < minBudget) return false;
        if (maxBudget !== null && !Number.isNaN(maxBudget) && effectiveRate > maxBudget) return false;

        if (hasDateWindow) {
          const booked = bookingCountsByHotelRoom.get(`${hotel._id}:${room._id}`) || 0;
          if (room.totalRooms - booked <= 0) return false;
        }
        return true;
      });

      if (matchingRooms.length === 0) continue;

      const startingRoom = matchingRooms.reduce((lowest, curr) =>
        curr.pricePerNight < lowest.pricePerNight ? curr : lowest
      );
      const effectiveStartingPrice = getEffectiveNightlyPrice(hotel, startingRoom.pricePerNight);
      const totalAvailableRooms = matchingRooms.reduce((sum, room) => {
        const booked = hasDateWindow
          ? bookingCountsByHotelRoom.get(`${hotel._id}:${room._id}`) || 0
          : 0;
        return sum + Math.max(0, room.totalRooms - booked);
      }, 0);

      enriched.push({
        ...hotel,
        distanceKm,
        latestReview: latestReviewByHotel.get(String(hotel._id)) || null,
        startingPricePerNight: startingRoom.pricePerNight,
        effectiveStartingPricePerNight: effectiveStartingPrice,
        matchingRoomCount: matchingRooms.length,
        availableUnitsForStay: totalAvailableRooms,
        requestedNights,
        estimatedStayTotal: requestedNights
          ? calculateBookingPricing(startingRoom, hotel, requestedNights).totalPrice
          : null
      });
    }

    if (sort === 'nearby' && hasCoords) {
      enriched.sort((a, b) => (a.distanceKm ?? 99999) - (b.distanceKm ?? 99999));
    } else if (sort === 'nearby_best' && hasCoords) {
      enriched.sort((a, b) => {
        const aScore = (a.distanceKm ?? 99999) - a.ratingAverage * 20;
        const bScore = (b.distanceKm ?? 99999) - b.ratingAverage * 20;
        return aScore - bScore;
      });
    } else if (sort === 'price_asc') {
      enriched.sort((a, b) => a.effectiveStartingPricePerNight - b.effectiveStartingPricePerNight);
    } else if (sort === 'price_desc') {
      enriched.sort((a, b) => b.effectiveStartingPricePerNight - a.effectiveStartingPricePerNight);
    } else if (sort === 'rating_desc') {
      enriched.sort((a, b) => b.ratingAverage - a.ratingAverage || b.reviewCount - a.reviewCount);
    } else {
      enriched.sort(
        (a, b) =>
          b.ratingAverage - a.ratingAverage ||
          a.effectiveStartingPricePerNight - b.effectiveStartingPricePerNight
      );
    }

    const cities = await Hotel.distinct('city');

    return res.json({
      hotels: enriched,
      meta: {
        total: enriched.length,
        cities: cities.sort(),
        facilities: ALLOWED_FACILITIES,
        locationApplied: hasCoords
      }
    });
  } catch (error) {
    next(error);
  }
}

export async function getHotelById(req, res, next) {
  try {
    const hotel = await Hotel.findById(req.params.id).lean();
    if (!hotel) {
      return res.status(404).json({ message: 'Hotel property not found' });
    }

    const checkInDate = parseUtcDate(req.query.checkIn);
    const checkOutDate = parseUtcDate(req.query.checkOut);
    const excludeBookingId = req.query.excludeBookingId || null;

    let availabilityMap = null;
    let nights = null;

    if (checkInDate && checkOutDate && calculateNights(checkInDate, checkOutDate) >= 1) {
      nights = calculateNights(checkInDate, checkOutDate);
      availabilityMap = await getAvailabilityMapForHotel(
        hotel,
        checkInDate,
        checkOutDate,
        excludeBookingId
      );
    }

    const roomsWithAvailability = hotel.roomTypes.map((room) => {
      const availableRooms = availabilityMap
        ? availabilityMap[String(room._id)] ?? room.totalRooms
        : room.totalRooms;
      const pricingPreview = nights ? calculateBookingPricing(room, hotel, nights) : null;

      return {
        ...room,
        availableRooms,
        isAvailable: availableRooms > 0,
        pricingPreview
      };
    });

    const reviews = await Review.find({ hotel: hotel._id })
      .populate('user', 'name')
      .sort({ createdAt: -1 })
      .lean();

    return res.json({
      hotel: {
        ...hotel,
        roomTypes: roomsWithAvailability
      },
      reviews
    });
  } catch (error) {
    next(error);
  }
}
