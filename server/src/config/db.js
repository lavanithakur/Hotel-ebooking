import { neon } from '@neondatabase/serverless';

let cachedSql = null;
let cachedConnectionString = null;
let schemaPromise = null;

function resolveDatabaseUrl(explicitUri) {
  return (
    explicitUri ||
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.DATABASE_URL_UNPOOLED ||
    process.env.POSTGRES_URL_NON_POOLING
  );
}

export function getSql(explicitUri) {
  const connectionString = resolveDatabaseUrl(explicitUri);
  if (!connectionString) {
    throw new Error('DATABASE_URL environment variable is required');
  }

  if (!cachedSql || cachedConnectionString !== connectionString) {
    cachedSql = neon(connectionString);
    cachedConnectionString = connectionString;
  }

  return cachedSql;
}

export async function ensureSchema(explicitUri) {
  const sql = getSql(explicitUri);
  if (!schemaPromise) {
    schemaPromise = (async () => {
      await sql`
        CREATE TABLE IF NOT EXISTS users (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          email TEXT NOT NULL UNIQUE,
          password_hash TEXT NOT NULL,
          role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;

      await sql`
        CREATE TABLE IF NOT EXISTS hotels (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          city TEXT NOT NULL,
          state TEXT NOT NULL DEFAULT '',
          area_tier TEXT NOT NULL DEFAULT 'Mid-Range' CHECK (area_tier IN ('Affordable', 'Mid-Range', 'Posh')),
          address TEXT NOT NULL,
          coordinates JSONB NOT NULL DEFAULT '{"lat": 19.076, "lng": 72.8777}'::jsonb,
          description TEXT NOT NULL,
          base_price_per_night DOUBLE PRECISION NOT NULL,
          tax_rate DOUBLE PRECISION NOT NULL DEFAULT 0.12,
          facilities JSONB NOT NULL DEFAULT '[]'::jsonb,
          image_url TEXT NOT NULL,
          gallery_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
          offer JSONB NOT NULL DEFAULT '{"active": false, "title": "", "discountPercent": 0, "description": ""}'::jsonb,
          room_types JSONB NOT NULL DEFAULT '[]'::jsonb,
          rating_average DOUBLE PRECISION NOT NULL DEFAULT 0,
          review_count INTEGER NOT NULL DEFAULT 0,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;

      await sql`CREATE INDEX IF NOT EXISTS idx_hotels_city ON hotels (city)`;
      await sql`CREATE INDEX IF NOT EXISTS idx_hotels_area_tier ON hotels (area_tier)`;
      await sql`CREATE INDEX IF NOT EXISTS idx_hotels_rating ON hotels (rating_average DESC)`;

      await sql`
        CREATE TABLE IF NOT EXISTS bookings (
          id TEXT PRIMARY KEY,
          booking_reference TEXT NOT NULL UNIQUE,
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          hotel_id TEXT NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
          room_type_id TEXT NOT NULL,
          room_type_name TEXT NOT NULL,
          check_in TIMESTAMPTZ NOT NULL,
          check_out TIMESTAMPTZ NOT NULL,
          nights INTEGER NOT NULL,
          guests INTEGER NOT NULL,
          special_requests TEXT NOT NULL DEFAULT '',
          pricing JSONB NOT NULL,
          status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'completed', 'cancelled')),
          cancelled_at TIMESTAMPTZ,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `;

      await sql`CREATE INDEX IF NOT EXISTS idx_bookings_user_id ON bookings (user_id, created_at DESC)`;
      await sql`CREATE INDEX IF NOT EXISTS idx_bookings_overlap ON bookings (hotel_id, room_type_id, status, check_in, check_out)`;

      await sql`
        CREATE TABLE IF NOT EXISTS reviews (
          id TEXT PRIMARY KEY,
          hotel_id TEXT NOT NULL REFERENCES hotels(id) ON DELETE CASCADE,
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          booking_id TEXT UNIQUE REFERENCES bookings(id) ON DELETE SET NULL,
          verified_stay BOOLEAN NOT NULL DEFAULT FALSE,
          rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
          title TEXT NOT NULL,
          comment TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          UNIQUE (hotel_id, user_id)
        )
      `;

      await sql`CREATE INDEX IF NOT EXISTS idx_reviews_hotel_created ON reviews (hotel_id, created_at DESC)`;
    })().catch((error) => {
      schemaPromise = null;
      throw error;
    });
  }

  await schemaPromise;
  return sql;
}

export async function connectDB(uri) {
  return ensureSchema(uri);
}
