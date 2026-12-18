import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import Hotel from '../models/Hotel.js';
import Booking from '../models/Booking.js';
import { syncCompletedBookings } from '../utils/bookingUtils.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = process.env.VERCEL
  ? '/tmp/uploads'
  : path.resolve(__dirname, '../../uploads');

const MIME_TO_EXT = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif'
};

export async function uploadImage(req, res, next) {
  try {
    const { dataUrl } = req.body;
    if (!dataUrl || typeof dataUrl !== 'string') {
      return res.status(400).json({ message: 'Image data is required' });
    }

    const match = /^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/.exec(dataUrl);
    if (!match) {
      return res.status(400).json({ message: 'Invalid image payload format' });
    }

    const mimeType = match[1].toLowerCase();
    const ext = MIME_TO_EXT[mimeType];
    if (!ext) {
      return res.status(400).json({
        message: 'Unsupported image format. Please upload JPG, PNG, WebP, or GIF.'
      });
    }

    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length === 0 || buffer.length > 8 * 1024 * 1024) {
      return res.status(400).json({ message: 'Image size must be under 8 MB' });
    }

    fs.mkdirSync(uploadsDir, { recursive: true });
    const filename = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;
    await fs.promises.writeFile(path.join(uploadsDir, filename), buffer);

    const url = `/uploads/${filename}`;
    return res.status(201).json({ url, filename });
  } catch (error) {
    next(error);
  }
}

function sanitizeHotelPayload(body) {
  const roomTypes = Array.isArray(body.roomTypes)
    ? body.roomTypes.map((room) => ({
        ...(room._id ? { _id: room._id } : {}),
        name: String(room.name || '').trim(),
        description: String(room.description || '').trim(),
        bedType: String(room.bedType || '1 King Bed').trim(),
        sizeSqm: Number(room.sizeSqm || 28),
        maxGuests: Number(room.maxGuests || 2),
        pricePerNight: Number(room.pricePerNight),
        totalRooms: Number(room.totalRooms || 1),
        imageUrl: String(room.imageUrl || '').trim()
      }))
    : [];

  const computedBasePrice =
    roomTypes.length > 0
      ? Math.min(...roomTypes.map((r) => r.pricePerNight).filter((p) => !Number.isNaN(p)))
      : Number(body.basePricePerNight);

  return {
    name: String(body.name || '').trim(),
    city: String(body.city || '').trim(),
    state: String(body.state || '').trim(),
    areaTier: ['Affordable', 'Mid-Range', 'Posh'].includes(body.areaTier)
      ? body.areaTier
      : 'Mid-Range',
    address: String(body.address || '').trim(),
    coordinates: {
      lat:
        body.coordinates?.lat !== undefined && body.coordinates.lat !== ''
          ? Number(body.coordinates.lat)
          : 19.076,
      lng:
        body.coordinates?.lng !== undefined && body.coordinates.lng !== ''
          ? Number(body.coordinates.lng)
          : 72.8777
    },
    description: String(body.description || '').trim(),
    basePricePerNight: Number(body.basePricePerNight || computedBasePrice),
    taxRate: body.taxRate !== undefined ? Number(body.taxRate) : 0.12,
    facilities: Array.isArray(body.facilities) ? body.facilities : [],
    imageUrl: String(body.imageUrl || '').trim(),
    galleryUrls: Array.isArray(body.galleryUrls) ? body.galleryUrls.filter(Boolean) : [],
    offer: {
      active: Boolean(body.offer?.active),
      title: String(body.offer?.title || '').trim(),
      discountPercent: Number(body.offer?.discountPercent || 0),
      description: String(body.offer?.description || '').trim()
    },
    roomTypes
  };
}

export async function getAdminOverview(req, res, next) {
  try {
    await syncCompletedBookings();

    const [
      totalProperties,
      activeBookingsCount,
      completedBookingsCount,
      cancelledBookingsCount,
      revenueAggregation
    ] = await Promise.all([
      Hotel.countDocuments(),
      Booking.countDocuments({ status: 'confirmed' }),
      Booking.countDocuments({ status: 'completed' }),
      Booking.countDocuments({ status: 'cancelled' }),
      Booking.aggregate([
        {
          $group: {
            _id: '$status',
            totalRevenue: { $sum: '$pricing.totalPrice' },
            count: { $sum: 1 }
          }
        }
      ])
    ]);

    const byStatus = new Map(revenueAggregation.map((item) => [item._id, item]));
    const confirmedRevenue = byStatus.get('confirmed')?.totalRevenue || 0;
    const completedRevenue = byStatus.get('completed')?.totalRevenue || 0;

    return res.json({
      metrics: {
        listedProperties: totalProperties,
        activeBookings: activeBookingsCount,
        completedBookings: completedBookingsCount,
        cancelledBookings: cancelledBookingsCount,
        confirmedRevenue: Math.round(confirmedRevenue * 100) / 100,
        completedRevenue: Math.round(completedRevenue * 100) / 100,
        totalActiveAndCompletedRevenue:
          Math.round((confirmedRevenue + completedRevenue) * 100) / 100
      }
    });
  } catch (error) {
    next(error);
  }
}

export async function listAdminHotels(req, res, next) {
  try {
    const hotels = await Hotel.find().sort({ createdAt: -1 }).lean();
    return res.json({ hotels });
  } catch (error) {
    next(error);
  }
}

export async function createHotel(req, res, next) {
  try {
    const payload = sanitizeHotelPayload(req.body);
    const hotel = await Hotel.create(payload);
    return res.status(201).json({ hotel });
  } catch (error) {
    next(error);
  }
}

export async function updateHotel(req, res, next) {
  try {
    const payload = sanitizeHotelPayload(req.body);
    const hotel = await Hotel.findById(req.params.id);

    if (!hotel) {
      return res.status(404).json({ message: 'Hotel property not found' });
    }

    hotel.set(payload);
    await hotel.save();

    return res.json({ hotel });
  } catch (error) {
    next(error);
  }
}

export async function deleteHotel(req, res, next) {
  try {
    const hotel = await Hotel.findById(req.params.id);
    if (!hotel) {
      return res.status(404).json({ message: 'Hotel property not found' });
    }

    const activeBookings = await Booking.countDocuments({
      hotel: hotel._id,
      status: 'confirmed'
    });

    if (activeBookings > 0) {
      return res.status(409).json({
        message: 'Cannot delete a property with active confirmed bookings'
      });
    }

    await hotel.deleteOne();
    return res.json({ message: 'Property deleted successfully' });
  } catch (error) {
    next(error);
  }
}

export async function listAdminBookings(req, res, next) {
  try {
    await syncCompletedBookings();

    const { status } = req.query;
    const filter = {};
    if (status && ['confirmed', 'completed', 'cancelled'].includes(status)) {
      filter.status = status;
    }

    const bookings = await Booking.find(filter)
      .populate('user', 'name email')
      .populate('hotel', 'name city')
      .sort({ createdAt: -1 })
      .lean();

    return res.json({ bookings });
  } catch (error) {
    next(error);
  }
}

export async function updateAdminBookingStatus(req, res, next) {
  try {
    const { status } = req.body;
    if (!['confirmed', 'completed', 'cancelled'].includes(status)) {
      return res.status(400).json({ message: 'Invalid booking status' });
    }

    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ message: 'Booking not found' });
    }

    booking.status = status;
    booking.cancelledAt = status === 'cancelled' ? new Date() : null;
    await booking.save();

    const populated = await Booking.findById(booking._id)
      .populate('user', 'name email')
      .populate('hotel', 'name city')
      .lean();

    return res.json({ booking: populated });
  } catch (error) {
    next(error);
  }
}
