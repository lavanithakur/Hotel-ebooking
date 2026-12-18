import crypto from 'crypto';
import { getSql } from '../config/db.js';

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

export async function getOverlappingBookingsByHotelRoom(checkIn, checkOut) {
  const sql = getSql();
  const rows = await sql`
    SELECT hotel_id, room_type_id, COUNT(*)::int AS count
    FROM bookings
    WHERE status <> 'cancelled'
      AND check_in < ${checkOut.toISOString()}
      AND check_out > ${checkIn.toISOString()}
    GROUP BY hotel_id, room_type_id
  `;
  return new Map(rows.map((row) => [`${row.hotel_id}:${row.room_type_id}`, row.count]));
}

export async function getOverlappingBookingCount({
  hotelId,
  roomTypeId,
  checkIn,
  checkOut,
  excludeBookingId = null
}) {
  const sql = getSql();
  const params = [
    String(hotelId),
    String(roomTypeId),
    checkOut.toISOString(),
    checkIn.toISOString()
  ];
  let excludeClause = '';
  if (excludeBookingId) {
    params.push(String(excludeBookingId));
    excludeClause = `AND id <> $${params.length}`;
  }

  const rows = await sql.query(
    `SELECT COUNT(*)::int AS count
     FROM bookings
     WHERE hotel_id = $1
       AND room_type_id = $2
       AND status <> 'cancelled'
       AND check_in < $3
       AND check_out > $4
       ${excludeClause}`,
    params
  );

  return rows[0]?.count || 0;
}

export async function getAvailabilityMapForHotel(hotel, checkIn, checkOut, excludeBookingId = null) {
  const sql = getSql();
  const params = [String(hotel._id), checkOut.toISOString(), checkIn.toISOString()];
  let excludeClause = '';
  if (excludeBookingId) {
    params.push(String(excludeBookingId));
    excludeClause = `AND id <> $${params.length}`;
  }

  const rows = await sql.query(
    `SELECT room_type_id, COUNT(*)::int AS booked_count
     FROM bookings
     WHERE hotel_id = $1
       AND status <> 'cancelled'
       AND check_in < $2
       AND check_out > $3
       ${excludeClause}
     GROUP BY room_type_id`,
    params
  );

  const bookedByRoom = new Map(rows.map((item) => [String(item.room_type_id), item.booked_count]));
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
  const sql = getSql();
  const todayUtc = getTodayUtc();
  const params = [todayUtc.toISOString()];
  const conditions = [`status = 'confirmed'`, `check_out <= $1`];

  if (filter._id) {
    params.push(String(filter._id));
    conditions.push(`id = $${params.length}`);
  }
  if (filter.user) {
    params.push(String(filter.user));
    conditions.push(`user_id = $${params.length}`);
  }
  if (filter.hotel) {
    params.push(String(filter.hotel));
    conditions.push(`hotel_id = $${params.length}`);
  }

  await sql.query(
    `UPDATE bookings SET status = 'completed', updated_at = NOW() WHERE ${conditions.join(' AND ')}`,
    params
  );
}

export function generateBookingReference() {
  return `LS-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}
