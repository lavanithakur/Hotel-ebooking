import crypto from 'crypto';
import Booking from '../models/Booking.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const roomLocks = new Map();

export function roundCurrency(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

export function parseUtcDate(input) {
  if (!input) return null;
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) return null;
    return new Date(Date.UTC(input.getUTCFullYear(), input.getUTCMonth(), input.getUTCDate()));
  }

  const str = String(input).trim();
  const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(str);
  if (ymdMatch) {
    const year = Number(ymdMatch[1]);
    const month = Number(ymdMatch[2]);
    const day = Number(ymdMatch[3]);
    const utc = new Date(Date.UTC(year, month - 1, day));
    if (
      utc.getUTCFullYear() !== year ||
      utc.getUTCMonth() !== month - 1 ||
      utc.getUTCDate() !== day
    ) {
      return null;
    }
    return utc;
  }

  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()));
}

export function getTodayUtc() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export function calculateNights(checkInDate, checkOutDate) {
  return Math.round((checkOutDate.getTime() - checkInDate.getTime()) / MS_PER_DAY);
}

export function calculateBookingPricing(roomType, hotel, nights) {
  const nightlyRate = roundCurrency(roomType.pricePerNight);
  const discountPercent = hotel.offer?.active ? Number(hotel.offer.discountPercent || 0) : 0;
  const discountedNightlyRate = roundCurrency(nightlyRate * (1 - discountPercent / 100));
  const roomSubtotal = roundCurrency(nightlyRate * nights);
  const discountedSubtotal = roundCurrency(discountedNightlyRate * nights);
  const discountAmount = roundCurrency(roomSubtotal - discountedSubtotal);
  const taxRate = typeof hotel.taxRate === 'number' ? hotel.taxRate : 0.12;
  const taxesAndFees = roundCurrency(discountedSubtotal * taxRate);
  const totalPrice = roundCurrency(discountedSubtotal + taxesAndFees);

  return {
    nightlyRate,
    discountPercent,
    discountedNightlyRate,
    roomSubtotal,
    discountAmount,
    taxRate,
    taxesAndFees,
    totalPrice
  };
}

export async function getOverlappingBookingCount({
  hotelId,
  roomTypeId,
  checkIn,
  checkOut,
  excludeBookingId = null
}) {
  const query = {
    hotel: hotelId,
    roomTypeId,
    status: { $ne: 'cancelled' },
    checkIn: { $lt: checkOut },
    checkOut: { $gt: checkIn }
  };

  if (excludeBookingId) {
    query._id = { $ne: excludeBookingId };
  }

  return Booking.countDocuments(query);
}

export async function getAvailabilityMapForHotel(hotel, checkIn, checkOut, excludeBookingId = null) {
  const matchQuery = {
    hotel: hotel._id,
    status: { $ne: 'cancelled' },
    checkIn: { $lt: checkOut },
    checkOut: { $gt: checkIn }
  };

  if (excludeBookingId) {
    matchQuery._id = { $ne: excludeBookingId };
  }

  const grouped = await Booking.aggregate([
    { $match: matchQuery },
    { $group: { _id: '$roomTypeId', bookedCount: { $sum: 1 } } }
  ]);

  const bookedByRoom = new Map(grouped.map((item) => [String(item._id), item.bookedCount]));
  const availability = {};

  for (const room of hotel.roomTypes) {
    const booked = bookedByRoom.get(String(room._id)) || 0;
    availability[String(room._id)] = Math.max(0, room.totalRooms - booked);
  }

  return availability;
}

export async function withRoomLock(lockKey, task) {
  const previous = roomLocks.get(lockKey) || Promise.resolve();
  let release;
  const current = new Promise((resolve) => {
    release = resolve;
  });
  const chained = previous.then(() => current);
  roomLocks.set(lockKey, chained);

  await previous;
  try {
    return await task();
  } finally {
    release();
    if (roomLocks.get(lockKey) === chained) {
      roomLocks.delete(lockKey);
    }
  }
}

export async function syncCompletedBookings(filter = {}) {
  const todayUtc = getTodayUtc();
  await Booking.updateMany(
    {
      ...filter,
      status: 'confirmed',
      checkOut: { $lte: todayUtc }
    },
    {
      $set: { status: 'completed' }
    }
  );
}

export function generateBookingReference() {
  return `LS-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}
