import crypto from 'crypto';
import { getSql } from '../config/db.js';

export const ALLOWED_FACILITIES = [
  'Wi-Fi',
  'Breakfast',
  'Parking',
  'Pool',
  'Gym',
  'Restaurant',
  'Workspace'
];

function createValidationError(message) {
  const err = new Error(message);
  err.statusCode = 400;
  return err;
}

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

export function serializeHotelRow(row) {
  if (!row) return null;
  const coordinates = parseJsonField(row.coordinates, { lat: 19.076, lng: 72.8777 });
  const facilities = parseJsonField(row.facilities, []);
  const galleryUrls = parseJsonField(row.gallery_urls, []);
  const offer = parseJsonField(row.offer, {
    active: false,
    title: '',
    discountPercent: 0,
    description: ''
  });
  const roomTypes = parseJsonField(row.room_types, []);

  return {
    _id: row.id,
    name: row.name,
    city: row.city,
    state: row.state || '',
    areaTier: row.area_tier,
    address: row.address,
    coordinates,
    description: row.description,
    basePricePerNight: Number(row.base_price_per_night),
    taxRate: Number(row.tax_rate),
    facilities,
    imageUrl: row.image_url,
    galleryUrls,
    offer,
    roomTypes,
    ratingAverage: Number(row.rating_average || 0),
    reviewCount: Number(row.review_count || 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function normalizeAndValidateHotel(payload) {
  const name = String(payload.name || '').trim();
  if (!name || name.length > 120) {
    throw createValidationError('Hotel name is required and cannot exceed 120 characters');
  }

  const city = String(payload.city || '').trim();
  if (!city) {
    throw createValidationError('City or location is required');
  }

  const state = String(payload.state || '').trim();
  const areaTier = ['Affordable', 'Mid-Range', 'Posh'].includes(payload.areaTier)
    ? payload.areaTier
    : 'Mid-Range';

  const address = String(payload.address || '').trim();
  if (!address) {
    throw createValidationError('Street address is required');
  }

  const description = String(payload.description || '').trim();
  if (!description || description.length > 1200) {
    throw createValidationError('Property description is required (max 1200 characters)');
  }

  const imageUrl = String(payload.imageUrl || '').trim();
  if (!imageUrl) {
    throw createValidationError('Primary image URL is required');
  }

  const rawRooms = Array.isArray(payload.roomTypes) ? payload.roomTypes : [];
  if (rawRooms.length === 0) {
    throw createValidationError('At least one room type is required');
  }

  const roomTypes = rawRooms.map((room) => {
    const roomName = String(room.name || '').trim();
    if (!roomName || roomName.length > 80) {
      throw createValidationError('Room type name is required (max 80 characters)');
    }
    const maxGuests = Number(room.maxGuests);
    if (!Number.isFinite(maxGuests) || maxGuests < 1 || maxGuests > 12) {
      throw createValidationError('Room guest capacity must be between 1 and 12');
    }
    const pricePerNight = Number(room.pricePerNight);
    if (!Number.isFinite(pricePerNight) || pricePerNight < 1) {
      throw createValidationError('Room price per night must be greater than 0');
    }
    const totalRooms = Number(room.totalRooms);
    if (!Number.isFinite(totalRooms) || totalRooms < 1 || totalRooms > 500) {
      throw createValidationError('Room inventory count must be between 1 and 500');
    }
    const sizeSqm = Number(room.sizeSqm || 28);
    return {
      _id: room._id ? String(room._id) : crypto.randomUUID(),
      name: roomName,
      description: String(room.description || '').trim().slice(0, 400),
      bedType: String(room.bedType || '1 King Bed').trim(),
      sizeSqm: Number.isFinite(sizeSqm) && sizeSqm >= 10 ? sizeSqm : 28,
      maxGuests,
      pricePerNight,
      totalRooms,
      imageUrl: String(room.imageUrl || '').trim()
    };
  });

  const minRoomPrice = Math.min(...roomTypes.map((r) => r.pricePerNight));
  const basePricePerNight = Number(payload.basePricePerNight || minRoomPrice);
  if (!Number.isFinite(basePricePerNight) || basePricePerNight < 1) {
    throw createValidationError('Base price per night must be greater than 0');
  }

  const taxRate = payload.taxRate !== undefined ? Number(payload.taxRate) : 0.12;
  if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 0.35) {
    throw createValidationError('Tax rate must be between 0 and 0.35');
  }

  const facilities = Array.isArray(payload.facilities)
    ? payload.facilities.filter((item) => ALLOWED_FACILITIES.includes(item))
    : [];

  const galleryUrls = Array.isArray(payload.galleryUrls)
    ? payload.galleryUrls.map((u) => String(u || '').trim()).filter(Boolean)
    : [];

  const coordinates = {
    lat:
      payload.coordinates?.lat !== undefined && payload.coordinates.lat !== ''
        ? Number(payload.coordinates.lat)
        : 19.076,
    lng:
      payload.coordinates?.lng !== undefined && payload.coordinates.lng !== ''
        ? Number(payload.coordinates.lng)
        : 72.8777
  };

  const discountPercent = Number(payload.offer?.discountPercent || 0);
  if (!Number.isFinite(discountPercent) || discountPercent < 0 || discountPercent > 75) {
    throw createValidationError('Offer discount must be between 0 and 75%');
  }

  const offer = {
    active: Boolean(payload.offer?.active),
    title: String(payload.offer?.title || '').trim().slice(0, 80),
    discountPercent,
    description: String(payload.offer?.description || '').trim().slice(0, 200)
  };

  return {
    name,
    city,
    state,
    areaTier,
    address,
    coordinates,
    description,
    basePricePerNight,
    taxRate,
    facilities,
    imageUrl,
    galleryUrls,
    offer,
    roomTypes
  };
}

const Hotel = {
  async findFiltered({ city, areaTier, facilities, activeOffers, minRating } = {}) {
    const sql = getSql();
    const conditions = [];
    const params = [];

    if (city && String(city).trim()) {
      params.push(`%${String(city).trim()}%`);
      const idx = params.length;
      conditions.push(`(city ILIKE $${idx} OR state ILIKE $${idx} OR name ILIKE $${idx} OR address ILIKE $${idx})`);
    }

    if (areaTier && ['Affordable', 'Mid-Range', 'Posh'].includes(String(areaTier))) {
      params.push(String(areaTier));
      conditions.push(`area_tier = $${params.length}`);
    }

    if (facilities) {
      const requested = String(facilities)
        .split(',')
        .map((item) => item.trim())
        .filter((item) => ALLOWED_FACILITIES.includes(item));
      if (requested.length > 0) {
        params.push(JSON.stringify(requested));
        conditions.push(`facilities @> $${params.length}::jsonb`);
      }
    }

    if (activeOffers === 'true') {
      conditions.push(
        `COALESCE((offer->>'active')::boolean, false) = true AND COALESCE((offer->>'discountPercent')::numeric, 0) > 0`
      );
    }

    if (minRating !== undefined && minRating !== '' && !Number.isNaN(Number(minRating))) {
      params.push(Number(minRating));
      conditions.push(`rating_average >= $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const rows = await sql.query(`SELECT * FROM hotels ${whereClause}`, params);
    return rows.map(serializeHotelRow);
  },

  async findAllSorted() {
    const sql = getSql();
    const rows = await sql`SELECT * FROM hotels ORDER BY created_at DESC`;
    return rows.map(serializeHotelRow);
  },

  async findById(id) {
    if (!id) return null;
    const sql = getSql();
    const rows = await sql`SELECT * FROM hotels WHERE id = ${String(id)} LIMIT 1`;
    return serializeHotelRow(rows[0]);
  },

  async exists(id) {
    if (!id) return false;
    const sql = getSql();
    const rows = await sql`SELECT 1 FROM hotels WHERE id = ${String(id)} LIMIT 1`;
    return rows.length > 0;
  },

  async distinctCities() {
    const sql = getSql();
    const rows = await sql`SELECT DISTINCT city FROM hotels ORDER BY city ASC`;
    return rows.map((row) => row.city);
  },

  async count() {
    const sql = getSql();
    const rows = await sql`SELECT COUNT(*)::int AS count FROM hotels`;
    return rows[0]?.count || 0;
  },

  async create(payload) {
    const data = normalizeAndValidateHotel(payload);
    const id = crypto.randomUUID();
    const sql = getSql();
    const rows = await sql`
      INSERT INTO hotels (
        id, name, city, state, area_tier, address, coordinates, description,
        base_price_per_night, tax_rate, facilities, image_url, gallery_urls, offer, room_types
      )
      VALUES (
        ${id},
        ${data.name},
        ${data.city},
        ${data.state},
        ${data.areaTier},
        ${data.address},
        ${JSON.stringify(data.coordinates)}::jsonb,
        ${data.description},
        ${data.basePricePerNight},
        ${data.taxRate},
        ${JSON.stringify(data.facilities)}::jsonb,
        ${data.imageUrl},
        ${JSON.stringify(data.galleryUrls)}::jsonb,
        ${JSON.stringify(data.offer)}::jsonb,
        ${JSON.stringify(data.roomTypes)}::jsonb
      )
      RETURNING *
    `;
    return serializeHotelRow(rows[0]);
  },

  async updateById(id, payload) {
    const data = normalizeAndValidateHotel(payload);
    const sql = getSql();
    const rows = await sql`
      UPDATE hotels
      SET
        name = ${data.name},
        city = ${data.city},
        state = ${data.state},
        area_tier = ${data.areaTier},
        address = ${data.address},
        coordinates = ${JSON.stringify(data.coordinates)}::jsonb,
        description = ${data.description},
        base_price_per_night = ${data.basePricePerNight},
        tax_rate = ${data.taxRate},
        facilities = ${JSON.stringify(data.facilities)}::jsonb,
        image_url = ${data.imageUrl},
        gallery_urls = ${JSON.stringify(data.galleryUrls)}::jsonb,
        offer = ${JSON.stringify(data.offer)}::jsonb,
        room_types = ${JSON.stringify(data.roomTypes)}::jsonb,
        updated_at = NOW()
      WHERE id = ${String(id)}
      RETURNING *
    `;
    return serializeHotelRow(rows[0]);
  },

  async updateRating(id, { ratingAverage, reviewCount }) {
    const sql = getSql();
    await sql`
      UPDATE hotels
      SET rating_average = ${Number(ratingAverage)}, review_count = ${Number(reviewCount)}, updated_at = NOW()
      WHERE id = ${String(id)}
    `;
  },

  async deleteById(id) {
    const sql = getSql();
    const rows = await sql`DELETE FROM hotels WHERE id = ${String(id)} RETURNING id`;
    return rows.length > 0;
  },

  async insertMany(items) {
    const created = [];
    for (const item of items) {
      created.push(await Hotel.create(item));
    }
    return created;
  },

  async deleteAll() {
    const sql = getSql();
    await sql`DELETE FROM hotels`;
  }
};

export default Hotel;
