import mongoose from 'mongoose';

export const ALLOWED_FACILITIES = [
  'Wi-Fi',
  'Breakfast',
  'Parking',
  'Pool',
  'Gym',
  'Restaurant',
  'Workspace'
];

const roomTypeSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Room type name is required'],
      trim: true,
      maxlength: [80, 'Room type name cannot exceed 80 characters']
    },
    description: {
      type: String,
      trim: true,
      maxlength: [400, 'Room description cannot exceed 400 characters'],
      default: ''
    },
    bedType: {
      type: String,
      trim: true,
      default: '1 King Bed'
    },
    sizeSqm: {
      type: Number,
      min: [10, 'Room size must be at least 10 sqm'],
      default: 28
    },
    maxGuests: {
      type: Number,
      required: [true, 'Maximum guest capacity is required'],
      min: [1, 'Room capacity must be at least 1 guest'],
      max: [12, 'Room capacity cannot exceed 12 guests']
    },
    pricePerNight: {
      type: Number,
      required: [true, 'Room price per night is required'],
      min: [1, 'Price per night must be greater than 0']
    },
    totalRooms: {
      type: Number,
      required: [true, 'Room inventory count is required'],
      min: [1, 'Inventory count must be at least 1'],
      max: [500, 'Inventory count cannot exceed 500']
    },
    imageUrl: {
      type: String,
      trim: true,
      default: ''
    }
  },
  { _id: true }
);

const offerSchema = new mongoose.Schema(
  {
    active: {
      type: Boolean,
      default: false
    },
    title: {
      type: String,
      trim: true,
      maxlength: [80, 'Offer title cannot exceed 80 characters'],
      default: ''
    },
    discountPercent: {
      type: Number,
      min: [0, 'Discount cannot be negative'],
      max: [75, 'Discount cannot exceed 75%'],
      default: 0
    },
    description: {
      type: String,
      trim: true,
      maxlength: [200, 'Offer description cannot exceed 200 characters'],
      default: ''
    }
  },
  { _id: false }
);

const hotelSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Hotel name is required'],
      trim: true,
      maxlength: [120, 'Hotel name cannot exceed 120 characters']
    },
    city: {
      type: String,
      required: [true, 'City or location is required'],
      trim: true,
      index: true
    },
    state: {
      type: String,
      trim: true,
      default: '',
      index: true
    },
    areaTier: {
      type: String,
      enum: ['Affordable', 'Mid-Range', 'Posh'],
      default: 'Mid-Range',
      index: true
    },
    address: {
      type: String,
      required: [true, 'Street address is required'],
      trim: true
    },
    coordinates: {
      lat: {
        type: Number,
        min: -90,
        max: 90,
        default: 19.076
      },
      lng: {
        type: Number,
        min: -180,
        max: 180,
        default: 72.8777
      }
    },
    description: {
      type: String,
      required: [true, 'Property description is required'],
      trim: true,
      maxlength: [1200, 'Description cannot exceed 1200 characters']
    },
    basePricePerNight: {
      type: Number,
      required: [true, 'Base price per night is required'],
      min: [1, 'Base price must be greater than 0'],
      index: true
    },
    taxRate: {
      type: Number,
      min: [0, 'Tax rate cannot be negative'],
      max: [0.35, 'Tax rate cannot exceed 35%'],
      default: 0.12
    },
    facilities: {
      type: [String],
      enum: {
        values: ALLOWED_FACILITIES,
        message: 'Invalid facility value'
      },
      default: []
    },
    imageUrl: {
      type: String,
      required: [true, 'Primary image URL is required'],
      trim: true
    },
    galleryUrls: {
      type: [String],
      default: []
    },
    offer: {
      type: offerSchema,
      default: () => ({ active: false, title: '', discountPercent: 0, description: '' })
    },
    roomTypes: {
      type: [roomTypeSchema],
      validate: {
        validator: (rooms) => Array.isArray(rooms) && rooms.length > 0,
        message: 'At least one room type is required'
      }
    },
    ratingAverage: {
      type: Number,
      min: 0,
      max: 5,
      default: 0,
      index: true
    },
    reviewCount: {
      type: Number,
      min: 0,
      default: 0
    }
  },
  {
    timestamps: true
  }
);

hotelSchema.index({ city: 'text', name: 'text', address: 'text' });
hotelSchema.index({ 'offer.active': 1, basePricePerNight: 1 });

export default mongoose.model('Hotel', hotelSchema);
