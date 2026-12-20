import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import { connectDB } from './config/db.js';
import authRoutes from './routes/authRoutes.js';
import hotelRoutes from './routes/hotelRoutes.js';
import bookingRoutes from './routes/bookingRoutes.js';
import reviewRoutes from './routes/reviewRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env') });
if (!process.env.DATABASE_URL && !process.env.POSTGRES_URL) {
  dotenv.config({ path: path.resolve(__dirname, '../../.env.local') });
}

const app = express();
app.set('trust proxy', 1);

const allowedOrigins = (
  process.env.CLIENT_ORIGIN ||
  'http://localhost:5173,http://localhost:5000'
)
  .split(',')
  .map((item) => item.trim())
  .filter(Boolean);

const LOCALHOST_ORIGIN_RE = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i;

app.use((req, res, next) => {
  const hostOrigin = req.get('host') ? `${req.protocol}://${req.get('host')}` : null;
  const corsMiddleware = cors({
    origin: (origin, callback) => {
      if (
        !origin ||
        allowedOrigins.includes(origin) ||
        LOCALHOST_ORIGIN_RE.test(origin) ||
        (hostOrigin && origin === hostOrigin)
      ) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true
  });
  return corsMiddleware(req, res, next);
});

const uploadsDir = process.env.VERCEL
  ? '/tmp/uploads'
  : path.resolve(__dirname, '../uploads');
const clientDistDir = path.resolve(__dirname, '../../client/dist');

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

app.use(express.json({ limit: '12mb' }));
app.use('/uploads', express.static(uploadsDir));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'stayease-api' });
});

async function ensureDatabaseReady() {
  await connectDB();
}

app.use('/api', async (_req, _res, next) => {
  try {
    await ensureDatabaseReady();
    next();
  } catch (error) {
    next(error);
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/hotels', hotelRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/reviews', reviewRoutes);
app.use('/api/admin', adminRoutes);

app.use('/api', notFound);

if (fs.existsSync(clientDistDir)) {
  app.use(express.static(clientDistDir));
  app.get('*', (req, res) => {
    res.sendFile(path.join(clientDistDir, 'index.html'));
  });
} else {
  app.use(notFound);
}

app.use(errorHandler);

const PORT = Number(process.env.PORT || 5000);

if (!process.env.VERCEL) {
  ensureDatabaseReady()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`StayEase API listening on http://localhost:${PORT}`);
      });
    })
    .catch((error) => {
      console.error('Failed to start server:', error);
      process.exit(1);
    });
}

export default app;