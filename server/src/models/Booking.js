import crypto from 'crypto';
import { getSql } from '../config/db.js';

function parseJsonField(value, fallback) {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'string') {
    try {
      return JSON.parse(value);
    } catch {
      return fallback;
    }
  }
  return value;
}

function serializeBookingRow(row, { withHotel = false, withUser = false } = {}) {
  if (!row) return null;

  let hotelField = row.hotel_id;
  if (withHotel && row.hotel_name) {
    hotelField = {
      _id: row.hotel_id,
      name: row.hotel_name,
      city: row.hotel_city,
      ...(row.hotel_address !== undefined ? { address: row.hotel_address } : {}),
      ...(row.hotel_image_url !== undefined ? { imageUrl: row.hotel_image_url } : {}),
      ...(row.hotel_offer !== undefined ? { offer: parseJsonField(row.hotel_offer, {}) } : {}),
      ...(row.hotel_tax_rate !== undefined ? { taxRate: Number(row.hotel_tax_rate) } : {}),
      ...(row.hotel_room_types !== undefined ? { roomTypes: parseJsonField(row.hotel_room_types, []) } : {})
    };
  }

  let userField = row.user_id;
  if (withUser && row.user_name) {
    userField = {
      _id: row.user_id,
      name: row.user_name,
      email: row.user_email
    };
  }

  return {
    _id: row.id,
    bookingReference: row.booking_reference,
    user: userField,
    hotel: hotelField,
    roomTypeId: row.room_type_id,
    roomTypeName: row.room_type_name,
    checkIn: row.check_in,
    checkOut: row.check_out,
    nights: Number(row.nights),
    guests: Number(row.guests),
    specialRequests: row.special_requests || '',
    pricing: parseJsonField(row.pricing, {}),
    status: row.status,
    cancelledAt: row.cancelled_at || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

const Booking = {
  async create({
    bookingReference,
    user,
    hotel,
    roomTypeId,
    roomTypeName,
    checkIn,
    checkOut,
    nights,
    guests,
    specialRequests = '',
    pricing,
    status = 'confirmed'
  }) {
    const id = crypto.randomUUID();
    const sql = getSql();
    const rows = await sql`
      INSERT INTO bookings (
        id, booking_reference, user_id, hotel_id, room_type_id, room_type_name,
        check_in, check_out, nights, guests, special_requests, pricing, status
      )
      VALUES (
        ${id},
        ${String(bookingReference).toUpperCase().trim()},
        ${String(user)},
        ${String(hotel)},
        ${String(roomTypeId)},
        ${String(roomTypeName).trim()},
        ${checkIn instanceof Date ? checkIn.toISOString() : checkIn},
        ${checkOut instanceof Date ? checkOut.toISOString() : checkOut},
        ${Number(nights)},
        ${Number(guests)},
        ${String(specialRequests || '').trim().slice(0, 400)},
        ${JSON.stringify(pricing)}::jsonb,
        ${status}
      )
      RETURNING *
    `;
    return serializeBookingRow(rows[0]);
  },

  async findById(id) {
    if (!id) return null;
    const sql = getSql();
    const rows = await sql`SELECT * FROM bookings WHERE id = ${String(id)} LIMIT 1`;
    return serializeBookingRow(rows[0]);
  },

  async findOneByUser({ id, userId, hotelId, status }) {
    const sql = getSql();
    const conditions = [];
    const params = [];

    if (id) {
      params.push(String(id));
      conditions.push(`id = $${params.length}`);
    }
    if (userId) {
      params.push(String(userId));
      conditions.push(`user_id = $${params.length}`);
    }
    if (hotelId) {
      params.push(String(hotelId));
      conditions.push(`hotel_id = $${params.length}`);
    }
    if (status) {
      params.push(String(status));
      conditions.push(`status = $${params.length}`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = await sql.query(`SELECT * FROM bookings ${where} LIMIT 1`, params);
    return serializeBookingRow(rows[0]);
  },

  async findByIdPopulatedForGuest(id) {
    const sql = getSql();
    const rows = await sql`
      SELECT
        b.*,
        h.name AS hotel_name,
        h.city AS hotel_city,
        h.address AS hotel_address,
        h.image_url AS hotel_image_url,
        h.offer AS hotel_offer,
        h.tax_rate AS hotel_tax_rate,
        h.room_types AS hotel_room_types
      FROM bookings b
      LEFT JOIN hotels h ON h.id = b.hotel_id
      WHERE b.id = ${String(id)}
      LIMIT 1
    `;
    return serializeBookingRow(rows[0], { withHotel: true });
  },

  async findByUserPopulated(userId) {
    const sql = getSql();
    const rows = await sql`
      SELECT
        b.*,
        h.name AS hotel_name,
        h.city AS hotel_city,
        h.address AS hotel_address,
        h.image_url AS hotel_image_url,
        h.offer AS hotel_offer,
        h.tax_rate AS hotel_tax_rate,
        h.room_types AS hotel_room_types
      FROM bookings b
      LEFT JOIN hotels h ON h.id = b.hotel_id
      WHERE b.user_id = ${String(userId)}
      ORDER BY b.created_at DESC
    `;
    return rows.map((row) => serializeBookingRow(row, { withHotel: true }));
  },

  async findAdminList({ status } = {}) {
    const sql = getSql();
    const params = [];
    let where = '';
    if (status && ['confirmed', 'completed', 'cancelled'].includes(status)) {
      params.push(status);
      where = `WHERE b.status = $1`;
    }
    const rows = await sql.query(
      `SELECT
        b.*,
        u.name AS user_name,
        u.email AS user_email,
        h.name AS hotel_name,
        h.city AS hotel_city
      FROM bookings b
      LEFT JOIN users u ON u.id = b.user_id
      LEFT JOIN hotels h ON h.id = b.hotel_id
      ${where}
      ORDER BY b.created_at DESC`,
      params
    );
    return rows.map((row) => serializeBookingRow(row, { withHotel: true, withUser: true }));
  },

  async findByIdPopulatedForAdmin(id) {
    const sql = getSql();
    const rows = await sql`
      SELECT
        b.*,
        u.name AS user_name,
        u.email AS user_email,
        h.name AS hotel_name,
        h.city AS hotel_city
      FROM bookings b
      LEFT JOIN users u ON u.id = b.user_id
      LEFT JOIN hotels h ON h.id = b.hotel_id
      WHERE b.id = ${String(id)}
      LIMIT 1
    `;
    return serializeBookingRow(rows[0], { withHotel: true, withUser: true });
  },

  async updateDetails(id, fields) {
    const sql = getSql();
    const rows = await sql`
      UPDATE bookings
      SET
        room_type_id = ${String(fields.roomTypeId)},
        room_type_name = ${String(fields.roomTypeName)},
        check_in = ${fields.checkIn instanceof Date ? fields.checkIn.toISOString() : fields.checkIn},
        check_out = ${fields.checkOut instanceof Date ? fields.checkOut.toISOString() : fields.checkOut},
        nights = ${Number(fields.nights)},
        guests = ${Number(fields.guests)},
        special_requests = ${String(fields.specialRequests || '').trim().slice(0, 400)},
        pricing = ${JSON.stringify(fields.pricing)}::jsonb,
        updated_at = NOW()
      WHERE id = ${String(id)}
      RETURNING *
    `;
    return serializeBookingRow(rows[0]);
  },

  async updateStatus(id, status, cancelledAt = null) {
    const sql = getSql();
    const rows = await sql`
      UPDATE bookings
      SET
        status = ${status},
        cancelled_at = ${cancelledAt ? cancelledAt.toISOString() : null},
        updated_at = NOW()
      WHERE id = ${String(id)}
      RETURNING *
    `;
    return serializeBookingRow(rows[0]);
  },

  async countByFilter({ hotelId, status } = {}) {
    const sql = getSql();
    const conditions = [];
    const params = [];
    if (hotelId) {
      params.push(String(hotelId));
      conditions.push(`hotel_id = $${params.length}`);
    }
    if (status) {
      params.push(String(status));
      conditions.push(`status = $${params.length}`);
    }
    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = await sql.query(`SELECT COUNT(*)::int AS count FROM bookings ${where}`, params);
    return rows[0]?.count || 0;
  },

  async getRevenueByStatus() {
    const sql = getSql();
    return sql`
      SELECT
        status,
        COALESCE(SUM((pricing->>'totalPrice')::numeric), 0)::float AS total_revenue,
        COUNT(*)::int AS count
      FROM bookings
      GROUP BY status
    `;
  },

  async insertMany(items) {
    const created = [];
    for (const item of items) {
      created.push(await Booking.create(item));
    }
    return created;
  },

  async deleteAll() {
    const sql = getSql();
    await sql`DELETE FROM bookings`;
  }
};

export default Booking;
