import crypto from 'crypto';
import { getSql } from '../config/db.js';

function serializeReviewRow(row, { withUser = false } = {}) {
  if (!row) return null;
  return {
    _id: row.id,
    hotel: row.hotel_id,
    user: withUser
      ? { _id: row.user_id, name: row.user_name || 'Guest' }
      : row.user_id,
    booking: row.booking_id || undefined,
    verifiedStay: Boolean(row.verified_stay),
    rating: Number(row.rating),
    title: row.title,
    comment: row.comment,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

const Review = {
  async create({ hotel, user, booking = null, verifiedStay = false, rating, title, comment }) {
    const id = crypto.randomUUID();
    const sql = getSql();
    const rows = await sql`
      INSERT INTO reviews (id, hotel_id, user_id, booking_id, verified_stay, rating, title, comment)
      VALUES (
        ${id},
        ${String(hotel)},
        ${String(user)},
        ${booking ? String(booking) : null},
        ${Boolean(verifiedStay)},
        ${Number(rating)},
        ${String(title).trim().slice(0, 100)},
        ${String(comment).trim().slice(0, 1000)}
      )
      RETURNING *
    `;
    return serializeReviewRow(rows[0]);
  },

  async findByIdPopulated(id) {
    const sql = getSql();
    const rows = await sql`
      SELECT r.*, u.name AS user_name
      FROM reviews r
      LEFT JOIN users u ON u.id = r.user_id
      WHERE r.id = ${String(id)}
      LIMIT 1
    `;
    return serializeReviewRow(rows[0], { withUser: true });
  },

  async findByHotelPopulated(hotelId) {
    const sql = getSql();
    const rows = await sql`
      SELECT r.*, u.name AS user_name
      FROM reviews r
      LEFT JOIN users u ON u.id = r.user_id
      WHERE r.hotel_id = ${String(hotelId)}
      ORDER BY r.created_at DESC
    `;
    return rows.map((row) => serializeReviewRow(row, { withUser: true }));
  },

  async findOneByHotelAndUser(hotelId, userId) {
    const sql = getSql();
    const rows = await sql`
      SELECT * FROM reviews
      WHERE hotel_id = ${String(hotelId)} AND user_id = ${String(userId)}
      LIMIT 1
    `;
    return serializeReviewRow(rows[0]);
  },

  async findByBookingIds(bookingIds) {
    if (!Array.isArray(bookingIds) || bookingIds.length === 0) return [];
    const sql = getSql();
    const rows = await sql`
      SELECT id, booking_id, rating, title, comment, created_at
      FROM reviews
      WHERE booking_id = ANY(${bookingIds.map(String)})
    `;
    return rows.map((row) => ({
      _id: row.id,
      booking: row.booking_id,
      rating: Number(row.rating),
      title: row.title,
      comment: row.comment,
      createdAt: row.created_at
    }));
  },

  async findLatestByHotelIds(hotelIds) {
    if (!Array.isArray(hotelIds) || hotelIds.length === 0) return new Map();
    const sql = getSql();
    const rows = await sql`
      SELECT DISTINCT ON (r.hotel_id)
        r.hotel_id, r.rating, r.title, r.comment, r.verified_stay, u.name AS user_name
      FROM reviews r
      LEFT JOIN users u ON u.id = r.user_id
      WHERE r.hotel_id = ANY(${hotelIds.map(String)})
      ORDER BY r.hotel_id, r.created_at DESC
    `;

    const map = new Map();
    for (const row of rows) {
      map.set(String(row.hotel_id), {
        rating: Number(row.rating),
        title: row.title,
        comment: row.comment,
        userName: row.user_name || 'Guest',
        verifiedStay: Boolean(row.verified_stay)
      });
    }
    return map;
  },

  async getStatsForHotel(hotelId) {
    const sql = getSql();
    const rows = await sql`
      SELECT AVG(rating)::float AS avg_rating, COUNT(*)::int AS count
      FROM reviews
      WHERE hotel_id = ${String(hotelId)}
    `;
    return rows[0] || { avg_rating: 0, count: 0 };
  },

  async getStatsForAllHotels() {
    const sql = getSql();
    return sql`
      SELECT hotel_id, AVG(rating)::float AS avg_rating, COUNT(*)::int AS count
      FROM reviews
      GROUP BY hotel_id
    `;
  },

  async insertMany(items) {
    const created = [];
    for (const item of items) {
      created.push(await Review.create(item));
    }
    return created;
  },

  async deleteAll() {
    const sql = getSql();
    await sql`DELETE FROM reviews`;
  }
};

export default Review;
