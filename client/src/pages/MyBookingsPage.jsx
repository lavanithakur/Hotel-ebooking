import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import api from '../api/client';
import HotelImage from '../components/HotelImage';
import { CloseIcon, StarIcon } from '../components/Icons';
import {
  addDaysToInput,
  calculateNightsBetween,
  formatReadableDate,
  getTodayInputValue,
  toDateInputValue
} from '../utils/dateUtils';
import { computeClientPricing, formatCurrency } from '../utils/formatters';

export default function MyBookingsPage() {
  const location = useLocation();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(location.state?.notice || '');

  // Edit booking modal state
  const [editingBooking, setEditingBooking] = useState(null);
  const [editHotelDetail, setEditHotelDetail] = useState(null);
  const [editForm, setEditForm] = useState({
    roomTypeId: '',
    checkIn: '',
    checkOut: '',
    guests: 1,
    specialRequests: ''
  });
  const [editError, setEditError] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Cancel confirmation modal state
  const [cancellingBooking, setCancellingBooking] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  // Review modal state
  const [reviewingBooking, setReviewingBooking] = useState(null);
  const [reviewForm, setReviewForm] = useState({ rating: 5, title: '', comment: '' });
  const [reviewError, setReviewError] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  async function fetchBookings() {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/bookings/my');
      setBookings(res.data.bookings);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load your bookings');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchBookings();
  }, []);

  async function openEditModal(booking) {
    setEditingBooking(booking);
    setEditError('');
    const checkInVal = toDateInputValue(booking.checkIn);
    const checkOutVal = toDateInputValue(booking.checkOut);
    setEditForm({
      roomTypeId: booking.roomTypeId,
      checkIn: checkInVal,
      checkOut: checkOutVal,
      guests: booking.guests,
      specialRequests: booking.specialRequests || ''
    });

    try {
      const res = await api.get(`/hotels/${booking.hotel._id}`, {
        params: {
          checkIn: checkInVal,
          checkOut: checkOutVal,
          excludeBookingId: booking._id
        }
      });
      setEditHotelDetail(res.data.hotel);
    } catch (err) {
      setEditError('Failed to verify live room availability');
    }
  }

  useEffect(() => {
    if (!editingBooking || !editForm.checkIn || !editForm.checkOut) return;
    if (calculateNightsBetween(editForm.checkIn, editForm.checkOut) < 1) return;

    let cancelled = false;
    api
      .get(`/hotels/${editingBooking.hotel._id}`, {
        params: {
          checkIn: editForm.checkIn,
          checkOut: editForm.checkOut,
          excludeBookingId: editingBooking._id
        }
      })
      .then((res) => {
        if (!cancelled) setEditHotelDetail(res.data.hotel);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [editingBooking, editForm.checkIn, editForm.checkOut]);

  const editSelectedRoom = useMemo(() => {
    if (!editHotelDetail?.roomTypes) return null;
    return editHotelDetail.roomTypes.find((r) => r._id === editForm.roomTypeId) || null;
  }, [editHotelDetail, editForm.roomTypeId]);

  const editNights = calculateNightsBetween(editForm.checkIn, editForm.checkOut);

  const editPricingPreview = useMemo(() => {
    return computeClientPricing(editSelectedRoom, editHotelDetail, editNights);
  }, [editSelectedRoom, editHotelDetail, editNights]);

  async function handleSaveEdit(e) {
    e.preventDefault();
    setEditError('');
    setSavingEdit(true);
    try {
      const res = await api.patch(`/bookings/${editingBooking._id}`, editForm);
      setBookings((prev) =>
        prev.map((item) => (item._id === editingBooking._id ? { ...item, ...res.data.booking } : item))
      );
      setNotice(`Booking ${res.data.booking.bookingReference} updated.`);
      setEditingBooking(null);
      setEditHotelDetail(null);
    } catch (err) {
      setEditError(err.response?.data?.message || 'Unable to update reservation');
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleConfirmCancel() {
    if (!cancellingBooking) return;
    setCancelling(true);
    try {
      const res = await api.post(`/bookings/${cancellingBooking._id}/cancel`);
      setBookings((prev) =>
        prev.map((item) =>
          item._id === cancellingBooking._id ? { ...item, ...res.data.booking } : item
        )
      );
      setNotice(
        `Reservation ${cancellingBooking.bookingReference} has been cancelled and room inventory released.`
      );
      setCancellingBooking(null);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to cancel reservation');
      setCancellingBooking(null);
    } finally {
      setCancelling(false);
    }
  }

  async function handleSubmitReview(e) {
    e.preventDefault();
    setReviewError('');
    setSubmittingReview(true);
    try {
      const res = await api.post('/reviews', {
        bookingId: reviewingBooking._id,
        rating: Number(reviewForm.rating),
        title: reviewForm.title,
        comment: reviewForm.comment
      });

      setBookings((prev) =>
        prev.map((b) =>
          b._id === reviewingBooking._id ? { ...b, review: res.data.review } : b
        )
      );
      setNotice('Verified guest review published.');
      setReviewingBooking(null);
      setReviewForm({ rating: 5, title: '', comment: '' });
    } catch (err) {
      setReviewError(err.response?.data?.message || 'Unable to submit review');
    } finally {
      setSubmittingReview(false);
    }
  }

  function statusBadgeClass(status) {
    if (status === 'confirmed') return 'badge badge-accent';
    if (status === 'cancelled') return 'badge badge-danger';
    return 'badge badge-neutral';
  }

  return (
    <div className="container page-section">
      <div className="page-header">
        <h1>My Bookings</h1>
        <p>Manage active reservations, modify stay dates, or submit verified reviews after completed stays.</p>
      </div>

      {notice && (
        <div className="alert alert-success" style={{ marginBottom: '16px' }}>
          {notice}
        </div>
      )}
      {error && (
        <div className="alert alert-error" style={{ marginBottom: '16px' }}>
          {error}
        </div>
      )}

      {loading ? (
        <div className="card card-body">Loading reservations...</div>
      ) : bookings.length === 0 ? (
        <div className="card card-body">
          <h3 style={{ marginTop: 0 }}>No reservations yet</h3>
          <p style={{ color: 'var(--text-secondary)' }}>
            Browse properties to book a direct room reservation with instant confirmation.
          </p>
          <Link to="/" className="btn btn-primary btn-sm">
            Browse Properties
          </Link>
        </div>
      ) : (
        <div className="booking-list">
          {bookings.map((booking) => (
            <article key={booking._id} className="card booking-item">
              <HotelImage
                src={booking.hotel?.imageUrl}
                alt={booking.hotel?.name || 'Hotel'}
                className="booking-thumb"
              />

              <div>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
                  <span className="tabular" style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-muted)' }}>
                    {booking.bookingReference}
                  </span>
                  <span className={statusBadgeClass(booking.status)}>
                    {booking.status.charAt(0).toUpperCase() + booking.status.slice(1)}
                  </span>
                </div>

                <h3 style={{ margin: '0 0 4px', fontSize: '18px' }}>
                  <Link to={`/hotels/${booking.hotel?._id}`}>{booking.hotel?.name}</Link>
                </h3>
                <div style={{ fontSize: '14px', color: 'var(--text-secondary)', marginBottom: '8px' }}>
                  {booking.roomTypeName} in {booking.hotel?.city}
                </div>

                <div className="room-specs tabular" style={{ marginBottom: '8px' }}>
                  <span>
                    Check-in: <strong>{formatReadableDate(booking.checkIn)}</strong>
                  </span>
                  <span>
                    Check-out: <strong>{formatReadableDate(booking.checkOut)}</strong>
                  </span>
                  <span>
                    {booking.nights} {booking.nights === 1 ? 'night' : 'nights'}, {booking.guests}{' '}
                    {booking.guests === 1 ? 'guest' : 'guests'}
                  </span>
                </div>

                {booking.specialRequests && (
                  <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                    Notes: {booking.specialRequests}
                  </div>
                )}

                {booking.review && (
                  <div
                    style={{
                      marginTop: '10px',
                      padding: '10px 12px',
                      backgroundColor: 'var(--bg-stone)',
                      borderRadius: '4px',
                      fontSize: '13px'
                    }}
                  >
                    <strong>Your Verified Review ({booking.review.rating}/5):</strong>{' '}
                    {booking.review.title}
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '10px' }}>
                <div style={{ textAlign: 'right' }}>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Total Paid / Due</div>
                  <div className="price-block-main tabular">
                    {formatCurrency(booking.pricing?.totalPrice)}
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)' }} className="tabular">
                    Incl. {formatCurrency(booking.pricing?.taxesAndFees)} taxes
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                  {booking.status === 'confirmed' && (
                    <>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => openEditModal(booking)}
                      >
                        Modify Stay
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger-outline btn-sm"
                        onClick={() => setCancellingBooking(booking)}
                      >
                        Cancel
                      </button>
                    </>
                  )}

                  {booking.status === 'completed' && !booking.review && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={() => {
                        setReviewingBooking(booking);
                        setReviewError('');
                        setReviewForm({ rating: 5, title: '', comment: '' });
                      }}
                    >
                      <StarIcon size={13} /> Write Verified Review
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {editingBooking && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Modify Reservation">
          <div className="modal-panel">
            <div className="modal-header">
              <h2 className="modal-title">Modify Reservation {editingBooking.bookingReference}</h2>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setEditingBooking(null)}
                aria-label="Close modal"
              >
                <CloseIcon />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div className="budget-row">
                <div className="field-group">
                  <label className="field-label" htmlFor="edit-checkin">
                    Check-in
                  </label>
                  <input
                    id="edit-checkin"
                    type="date"
                    className="input tabular"
                    min={getTodayInputValue()}
                    value={editForm.checkIn}
                    onChange={(e) => {
                      const nextIn = e.target.value;
                      setEditForm((prev) => ({
                        ...prev,
                        checkIn: nextIn,
                        checkOut:
                          calculateNightsBetween(nextIn, prev.checkOut) < 1
                            ? addDaysToInput(nextIn, 1)
                            : prev.checkOut
                      }));
                    }}
                    required
                  />
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="edit-checkout">
                    Check-out
                  </label>
                  <input
                    id="edit-checkout"
                    type="date"
                    className="input tabular"
                    min={addDaysToInput(editForm.checkIn, 1)}
                    value={editForm.checkOut}
                    onChange={(e) => setEditForm((prev) => ({ ...prev, checkOut: e.target.value }))}
                    required
                  />
                </div>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="edit-room">
                  Room Selection
                </label>
                <select
                  id="edit-room"
                  className="select"
                  value={editForm.roomTypeId}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, roomTypeId: e.target.value }))}
                >
                  {(editHotelDetail?.roomTypes || editingBooking.hotel?.roomTypes || []).map((room) => (
                    <option
                      key={room._id}
                      value={room._id}
                      disabled={room.availableRooms !== undefined && room.availableRooms <= 0}
                    >
                      {room.name} (Max {room.maxGuests} guests
                      {room.availableRooms !== undefined ? `, ${room.availableRooms} open` : ''})
                    </option>
                  ))}
                </select>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="edit-guests">
                  Guests
                </label>
                <select
                  id="edit-guests"
                  className="select tabular"
                  value={editForm.guests}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, guests: Number(e.target.value) }))}
                >
                  {[1, 2, 3, 4].map((num) => (
                    <option key={num} value={num}>
                      {num} {num === 1 ? 'Guest' : 'Guests'}
                    </option>
                  ))}
                </select>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="edit-requests">
                  Special Requests
                </label>
                <textarea
                  id="edit-requests"
                  className="textarea"
                  value={editForm.specialRequests}
                  onChange={(e) =>
                    setEditForm((prev) => ({ ...prev, specialRequests: e.target.value }))
                  }
                />
              </div>

              {editPricingPreview && (
                <div className="price-breakdown tabular">
                  <div className="price-row">
                    <span>Updated Stay ({editNights} nights)</span>
                    <span>{formatCurrency(editPricingPreview.roomSubtotal)}</span>
                  </div>
                  {editPricingPreview.discountAmount > 0 && (
                    <div className="price-row" style={{ color: 'var(--accent)' }}>
                      <span>Offer Discount</span>
                      <span>-{formatCurrency(editPricingPreview.discountAmount)}</span>
                    </div>
                  )}
                  <div className="price-row">
                    <span>Taxes & Fees</span>
                    <span>{formatCurrency(editPricingPreview.taxesAndFees)}</span>
                  </div>
                  <div className="price-row total">
                    <span>Recalculated Total</span>
                    <span>{formatCurrency(editPricingPreview.totalPrice)}</span>
                  </div>
                </div>
              )}

              {editError && <div className="alert alert-error">{editError}</div>}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setEditingBooking(null)}
                >
                  Discard
                </button>
                <button type="submit" className="btn btn-primary" disabled={savingEdit}>
                  {savingEdit ? 'Re-verifying & Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {cancellingBooking && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Cancel Reservation">
          <div className="modal-panel" style={{ maxWidth: '440px' }}>
            <div className="modal-header">
              <h2 className="modal-title">Cancel Reservation</h2>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setCancellingBooking(null)}
                aria-label="Close modal"
              >
                <CloseIcon />
              </button>
            </div>
            <p style={{ color: 'var(--text-secondary)', marginTop: 0 }}>
              Confirm cancellation for booking <strong>{cancellingBooking.bookingReference}</strong> at{' '}
              <strong>{cancellingBooking.hotel?.name}</strong>. Room inventory will be released immediately.
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setCancellingBooking(null)}
              >
                Keep Reservation
              </button>
              <button
                type="button"
                className="btn btn-danger-outline"
                disabled={cancelling}
                onClick={handleConfirmCancel}
              >
                {cancelling ? 'Cancelling...' : 'Confirm Cancellation'}
              </button>
            </div>
          </div>
        </div>
      )}

      {reviewingBooking && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Write Verified Review">
          <div className="modal-panel">
            <div className="modal-header">
              <h2 className="modal-title">Verified Stay Review</h2>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setReviewingBooking(null)}
                aria-label="Close modal"
              >
                <CloseIcon />
              </button>
            </div>

            <p style={{ marginTop: 0, color: 'var(--text-secondary)', fontSize: '14px' }}>
              Reviewing completed stay at <strong>{reviewingBooking.hotel?.name}</strong> (
              {reviewingBooking.roomTypeName}).
            </p>

            <form onSubmit={handleSubmitReview} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div className="field-group">
                <label className="field-label" htmlFor="review-rating">
                  Rating (1 to 5)
                </label>
                <select
                  id="review-rating"
                  className="select tabular"
                  value={reviewForm.rating}
                  onChange={(e) => setReviewForm((prev) => ({ ...prev, rating: Number(e.target.value) }))}
                >
                  <option value={5}>5 - Exceptional</option>
                  <option value={4}>4 - Very Good</option>
                  <option value={3}>3 - Satisfactory</option>
                  <option value={2}>2 - Below Expectations</option>
                  <option value={1}>1 - Poor</option>
                </select>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="review-title">
                  Review Title
                </label>
                <input
                  id="review-title"
                  type="text"
                  className="input"
                  placeholder="Summary of your stay"
                  value={reviewForm.title}
                  onChange={(e) => setReviewForm((prev) => ({ ...prev, title: e.target.value }))}
                  required
                />
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="review-comment">
                  Detailed Feedback
                </label>
                <textarea
                  id="review-comment"
                  className="textarea"
                  placeholder="Share factual notes about room comfort, acoustics, facilities, and service."
                  value={reviewForm.comment}
                  onChange={(e) => setReviewForm((prev) => ({ ...prev, comment: e.target.value }))}
                  required
                />
              </div>

              {reviewError && <div className="alert alert-error">{reviewError}</div>}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setReviewingBooking(null)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={submittingReview}>
                  {submittingReview ? 'Submitting...' : 'Publish Review'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
