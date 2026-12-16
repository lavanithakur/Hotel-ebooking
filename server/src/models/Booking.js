import mongoose from 'mongoose';

const bookingSchema = new mongoose.Schema(
  {
    bookingReference: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    hotel: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Hotel',
      required: true,
      index: true
    },
    roomTypeId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      index: true
    },
    roomTypeName: {
      type: String,
      required: true,
      trim: true
    },
    checkIn: {
      type: Date,
      required: [true, 'Check-in date is required']
    },
    checkOut: {
      type: Date,
      required: [true, 'Check-out date is required']
    },
    nights: {
      type: Number,
      required: true,
      min: [1, 'Stay must be at least 1 night']
    },
    guests: {
      type: Number,
      required: [true, 'Guest count is required'],
      min: [1, 'At least 1 guest is required']
    },
    specialRequests: {
      type: String,
      trim: true,
      maxlength: [400, 'Special requests cannot exceed 400 characters'],
      default: ''
    },
    pricing: {
      nightlyRate: { type: Number, required: true, min: 0 },
      discountPercent: { type: Number, default: 0, min: 0, max: 75 },
      discountedNightlyRate: { type: Number, required: true, min: 0 },
      roomSubtotal: { type: Number, required: true, min: 0 },
      discountAmount: { type: Number, default: 0, min: 0 },
      taxRate: { type: Number, required: true, min: 0 },
      taxesAndFees: { type: Number, required: true, min: 0 },
      totalPrice: { type: Number, required: true, min: 0 }
    },
    status: {
      type: String,
      enum: ['confirmed', 'completed', 'cancelled'],
      default: 'confirmed',
      index: true
    },
    cancelledAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true
  }
);

// Compound index to optimize conflict-safe overlap queries:
// existing.checkIn < newCheckOut AND existing.checkOut > newCheckIn
bookingSchema.index({ hotel: 1, roomTypeId: 1, status: 1, checkIn: 1, checkOut: 1 });

export default mongoose.model('Booking', bookingSchema);
