import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import HotelImage from '../components/HotelImage';
import {
  ArrowLeftIcon,
  FacilityIcon,
  MapPinIcon,
  StarIcon,
  UsersIcon
} from '../components/Icons';
import {
  addDaysToInput,
  calculateNightsBetween,
  formatReadableDate,
  getTodayInputValue
} from '../utils/dateUtils';
import { computeClientPricing, formatCurrency } from '../utils/formatters';

export default function HotelDetailsPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const defaultCheckIn = searchParams.get('checkIn') || addDaysToInput(getTodayInputValue(), 3);
  const defaultCheckOut =
    searchParams.get('checkOut') || addDaysToInput(defaultCheckIn, 3);
  const defaultGuests = Number(searchParams.get('guests') || 2);

  const [checkIn, setCheckIn] = useState(defaultCheckIn);
  const [checkOut, setCheckOut] = useState(defaultCheckOut);
  const [guests, setGuests] = useState(defaultGuests);
  const [selectedRoomId, setSelectedRoomId] = useState('');
  const [specialRequests, setSpecialRequests] = useState('');

  const [hotel, setHotel] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [bookingError, setBookingError] = useState('');

  const [ratingValue, setRatingValue] = useState(5);
  const [ratingHover, setRatingHover] = useState(0);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [reviewSuccess, setReviewSuccess] = useState('');

  const nights = calculateNightsBetween(checkIn, checkOut);

  useEffect(() => {
    let cancelled = false;
    async function loadHotel() {
      setLoading(true);
      setError('');
      try {
        const res = await api.get(`/hotels/${id}`, {
          params: { checkIn, checkOut }
        });
        if (cancelled) return;
        setHotel(res.data.hotel);
        setReviews(res.data.reviews || []);

        const rooms = res.data.hotel.roomTypes || [];
        if (rooms.length > 0) {
          const currentExists = rooms.some((r) => r._id === selectedRoomId);
          if (!currentExists) {
            const firstAvailable = rooms.find((r) => r.availableRooms > 0 && r.maxGuests >= guests) || rooms[0];
            setSelectedRoomId(firstAvailable._id);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.response?.data?.message || 'Unable to load property details');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadHotel();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, checkIn, checkOut]);

  const selectedRoom = useMemo(() => {
    if (!hotel?.roomTypes) return null;
    return hotel.roomTypes.find((r) => r._id === selectedRoomId) || hotel.roomTypes[0] || null;
  }, [hotel, selectedRoomId]);

  const userExistingReview = useMemo(() => {
    if (!user) return null;
    return reviews.find((rev) => rev.user?._id === user.id || rev.user === user.id) || null;
  }, [reviews, user]);

  const pricing = useMemo(() => {
    return computeClientPricing(selectedRoom, hotel, nights);
  }, [selectedRoom, hotel, nights]);

  async function handleSubmitRating(e) {
    e.preventDefault();
    setReviewError('');
    setReviewSuccess('');
    setReviewSubmitting(true);
    try {
      const res = await api.post('/reviews', {
        hotelId: hotel._id,
        rating: ratingValue,
        title: reviewTitle,
        comment: reviewComment
      });

      setReviews((prev) => [res.data.review, ...prev]);
      if (res.data.ratingSummary) {
        setHotel((prev) => ({
          ...prev,
          ratingAverage: res.data.ratingSummary.ratingAverage,
          reviewCount: res.data.ratingSummary.reviewCount
        }));
      }
      setReviewTitle('');
      setReviewComment('');
      setReviewSuccess('Thank you. Your rating and review have been published.');
    } catch (err) {
      setReviewError(err.response?.data?.message || 'Unable to submit rating');
    } finally {
      setReviewSubmitting(false);
    }
  }

  function handleCheckInChange(nextIn) {
    setCheckIn(nextIn);
    if (calculateNightsBetween(nextIn, checkOut) < 1) {
      setCheckOut(addDaysToInput(nextIn, 1));
    }
  }

  async function handleConfirmBooking(e) {
    e.preventDefault();
    setBookingError('');

    if (!user) {
      navigate('/login', { state: { from: `/hotels/${id}?checkIn=${checkIn}&checkOut=${checkOut}&guests=${guests}` } });
      return;
    }

    if (!selectedRoom) return;
    if (nights < 1) {
      setBookingError('Check-out date must be at least 1 night after check-in.');
      return;
    }
    if (guests > selectedRoom.maxGuests) {
      setBookingError(`${selectedRoom.name} accommodates at most ${selectedRoom.maxGuests} guests.`);
      return;
    }
    if (selectedRoom.availableRooms <= 0) {
      setBookingError('Selected room has no availability for these dates.');
      return;
    }

    setSubmitting(true);
    try {
      await api.post('/bookings', {
        hotelId: hotel._id,
        roomTypeId: selectedRoom._id,
        checkIn,
        checkOut,
        guests,
        specialRequests
      });
      navigate('/my-bookings', {
        state: { notice: `Reservation confirmed at ${hotel.name}.` }
      });
    } catch (err) {
      setBookingError(err.response?.data?.message || 'Booking could not be completed');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading && !hotel) {
    return (
      <div className="container page-section">
        <div className="card card-body">Loading property details...</div>
      </div>
    );
  }

  if (error || !hotel) {
    return (
      <div className="container page-section">
        <div className="alert alert-error">{error || 'Property not found'}</div>
        <Link to="/" className="btn btn-secondary" style={{ marginTop: '16px' }}>
          Back to Properties
        </Link>
      </div>
    );
  }

  const sideImages = [
    hotel.galleryUrls?.[0] || hotel.roomTypes?.[0]?.imageUrl || hotel.imageUrl,
    hotel.galleryUrls?.[1] || hotel.roomTypes?.[1]?.imageUrl || hotel.imageUrl
  ];

  return (
    <div className="container page-section">
      <Link to="/" className="breadcrumb">
        <ArrowLeftIcon size={15} />
        <span>All Properties</span>
      </Link>

      <div className="detail-header">
        <div>
          <div className="hotel-city">{hotel.city}</div>
          <h1 className="detail-title">{hotel.name}</h1>
          <p className="hotel-address">
            <MapPinIcon size={14} /> {hotel.address}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          {hotel.offer?.active && hotel.offer.discountPercent > 0 && (
            <span className="badge badge-accent">
              {hotel.offer.discountPercent}% Off: {hotel.offer.title}
            </span>
          )}
          <div className="rating-box tabular">
            <StarIcon size={14} />
            <span>
              {hotel.reviewCount > 0
                ? `${hotel.ratingAverage.toFixed(1)} (${hotel.reviewCount} verified ${
                    hotel.reviewCount === 1 ? 'review' : 'reviews'
                  })`
                : 'No verified reviews yet'}
            </span>
          </div>
        </div>
      </div>

      <div className="detail-gallery">
        <HotelImage src={hotel.imageUrl} alt={hotel.name} className="detail-hero-img" />
        <div className="detail-side-imgs">
          <HotelImage src={sideImages[0]} alt={`${hotel.name} interior`} />
          <HotelImage src={sideImages[1]} alt={`${hotel.name} suite`} />
        </div>
      </div>

      <div className="detail-grid">
        <div>
          <section className="card card-body" style={{ marginBottom: '24px' }}>
            <h2 style={{ marginTop: 0, fontSize: '20px' }}>Property Overview</h2>
            <p style={{ color: 'var(--text-secondary)', marginTop: 0 }}>{hotel.description}</p>
            {hotel.offer?.active && hotel.offer.description && (
              <div className="alert alert-success" style={{ marginBottom: '16px' }}>
                <strong>{hotel.offer.title}:</strong> {hotel.offer.description}
              </div>
            )}
            <div className="facility-chips">
              {hotel.facilities.map((facility) => (
                <span key={facility} className="facility-chip">
                  <FacilityIcon name={facility} size={14} />
                  {facility}
                </span>
              ))}
            </div>
          </section>

          <section style={{ marginBottom: '28px' }}>
            <div className="results-toolbar">
              <h2 style={{ margin: 0, fontSize: '20px' }}>Available Room Types</h2>
              <span className="results-count tabular">
                Live inventory for {nights} {nights === 1 ? 'night' : 'nights'}
              </span>
            </div>

            <div className="room-list">
              {hotel.roomTypes.map((room) => {
                const isSelected = selectedRoom?._id === room._id;
                const roomSoldOut = room.availableRooms <= 0;
                const exceedsGuests = guests > room.maxGuests;

                return (
                  <div
                    key={room._id}
                    className={`card room-card ${isSelected ? 'selected' : ''}`}
                  >
                    <HotelImage
                      src={room.imageUrl || hotel.imageUrl}
                      alt={room.name}
                      className="room-card-img"
                    />
                    <div className="room-card-body">
                      <div className="room-card-header">
                        <div>
                          <h3 style={{ margin: '0 0 4px', fontSize: '17px' }}>{room.name}</h3>
                          <div className="room-specs">
                            <span>{room.bedType}</span>
                            <span className="tabular">{room.sizeSqm} sqm</span>
                            <span className="tabular">
                              <UsersIcon size={13} /> Up to {room.maxGuests} guests
                            </span>
                          </div>
                        </div>

                        <div style={{ textAlign: 'right' }}>
                          <div className="price-block-main tabular">
                            {formatCurrency(
                              hotel.offer?.active
                                ? room.pricePerNight * (1 - (hotel.offer.discountPercent || 0) / 100)
                                : room.pricePerNight
                            )}
                            <span className="price-block-unit"> / night</span>
                          </div>
                          {hotel.offer?.active && hotel.offer.discountPercent > 0 && (
                            <div className="price-block-original tabular">
                              {formatCurrency(room.pricePerNight)}
                            </div>
                          )}
                        </div>
                      </div>

                      <p style={{ margin: 0, fontSize: '14px', color: 'var(--text-secondary)' }}>
                        {room.description}
                      </p>

                      <div
                        style={{
                          marginTop: 'auto',
                          paddingTop: '10px',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '12px'
                        }}
                      >
                        <span
                          className={`badge tabular ${
                            roomSoldOut ? 'badge-danger' : 'badge-accent'
                          }`}
                        >
                          {roomSoldOut
                            ? 'Sold out for selected dates'
                            : `${room.availableRooms} of ${room.totalRooms} available`}
                        </span>

                        <button
                          type="button"
                          className={`btn btn-sm ${isSelected ? 'btn-primary' : 'btn-secondary'}`}
                          disabled={roomSoldOut || exceedsGuests}
                          onClick={() => setSelectedRoomId(room._id)}
                        >
                          {exceedsGuests
                            ? `Max ${room.maxGuests} Guests`
                            : isSelected
                              ? 'Selected'
                              : 'Select Room'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="card card-body">
            <div className="results-toolbar" style={{ marginBottom: '16px' }}>
              <h2 style={{ margin: 0, fontSize: '20px' }}>Guest Ratings & Reviews</h2>
              <div className="rating-box tabular">
                <StarIcon size={14} filled={hotel.reviewCount > 0} />
                <span>
                  {hotel.reviewCount > 0
                    ? `${hotel.ratingAverage.toFixed(1)} / 5 (${hotel.reviewCount} ${
                        hotel.reviewCount === 1 ? 'review' : 'reviews'
                      })`
                    : 'No ratings yet'}
                </span>
              </div>
            </div>

            <div className="rating-form-box">
              <h3 style={{ marginTop: 0, marginBottom: '8px', fontSize: '16px' }}>
                Give a Rating & Review
              </h3>

              {!user ? (
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
                  <p style={{ margin: 0, fontSize: '14px', color: 'var(--text-secondary)' }}>
                    Sign in to rate this hotel and share your experience with other travelers.
                  </p>
                  <Link
                    to="/login"
                    state={{ from: `/hotels/${id}` }}
                    className="btn btn-primary btn-sm"
                  >
                    Sign In to Rate
                  </Link>
                </div>
              ) : userExistingReview ? (
                <div className="alert alert-success">
                  You rated this property {userExistingReview.rating}/5: &ldquo;{userExistingReview.title}&rdquo;.
                </div>
              ) : (
                <form onSubmit={handleSubmitRating} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div className="field-group">
                    <span className="field-label">Your Rating</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div className="star-picker" role="radiogroup" aria-label="Star Rating">
                        {[1, 2, 3, 4, 5].map((num) => {
                          const isActive = (ratingHover || ratingValue) >= num;
                          return (
                            <button
                              key={num}
                              type="button"
                              role="radio"
                              aria-checked={ratingValue === num}
                              aria-label={`${num} star${num > 1 ? 's' : ''}`}
                              className={`star-picker-btn ${isActive ? 'active' : ''}`}
                              onMouseEnter={() => setRatingHover(num)}
                              onMouseLeave={() => setRatingHover(0)}
                              onClick={() => setRatingValue(num)}
                            >
                              <StarIcon size={18} filled={isActive} />
                            </button>
                          );
                        })}
                      </div>
                      <span className="tabular" style={{ fontSize: '13px', color: 'var(--text-secondary)', fontWeight: 500 }}>
                        {ratingValue} / 5 ({['', 'Poor', 'Fair', 'Good', 'Very Good', 'Exceptional'][ratingValue]})
                      </span>
                    </div>
                  </div>

                  <div className="field-group">
                    <label className="field-label" htmlFor="direct-review-title">
                      Review Title
                    </label>
                    <input
                      id="direct-review-title"
                      type="text"
                      className="input"
                      placeholder="Summarize your impression or stay"
                      value={reviewTitle}
                      onChange={(e) => setReviewTitle(e.target.value)}
                      required
                    />
                  </div>

                  <div className="field-group">
                    <label className="field-label" htmlFor="direct-review-comment">
                      Your Review
                    </label>
                    <textarea
                      id="direct-review-comment"
                      className="textarea"
                      style={{ minHeight: '76px' }}
                      placeholder="Share details on rooms, location, cleanliness, or service."
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      required
                    />
                  </div>

                  {reviewError && <div className="alert alert-error">{reviewError}</div>}
                  {reviewSuccess && <div className="alert alert-success">{reviewSuccess}</div>}

                  <div>
                    <button type="submit" className="btn btn-primary btn-sm" disabled={reviewSubmitting}>
                      {reviewSubmitting ? 'Publishing Rating...' : 'Submit Rating'}
                    </button>
                  </div>
                </form>
              )}
            </div>

            {reviews.length === 0 ? (
              <p style={{ color: 'var(--text-secondary)', marginBottom: 0 }}>
                No reviews have been submitted for this property yet. Be the first to rate it above.
              </p>
            ) : (
              <div className="reviews-list">
                {reviews.map((rev) => (
                  <div key={rev._id} className="card review-card">
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '12px',
                        marginBottom: '6px'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <strong>{rev.title}</strong>
                        <span className={`badge ${rev.verifiedStay ? 'badge-accent' : 'badge-neutral'}`}>
                          {rev.verifiedStay ? 'Verified Stay' : 'Guest Review'}
                        </span>
                      </div>
                      <span className="rating-box tabular">
                        <StarIcon size={12} filled /> {rev.rating}.0
                      </span>
                    </div>
                    <p style={{ margin: '0 0 8px', color: 'var(--text-secondary)', fontSize: '14px' }}>
                      {rev.comment}
                    </p>
                    <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                      By {rev.user?.name || 'Guest'} on {formatReadableDate(rev.createdAt)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className="card booking-panel">
          <h2 style={{ margin: '0 0 14px', fontSize: '18px' }}>Reserve Direct</h2>
          <form onSubmit={handleConfirmBooking} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            <div className="budget-row">
              <div className="field-group">
                <label className="field-label" htmlFor="detail-checkin">
                  Check-in
                </label>
                <input
                  id="detail-checkin"
                  type="date"
                  className="input tabular"
                  min={getTodayInputValue()}
                  value={checkIn}
                  onChange={(e) => handleCheckInChange(e.target.value)}
                  required
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="detail-checkout">
                  Check-out
                </label>
                <input
                  id="detail-checkout"
                  type="date"
                  className="input tabular"
                  min={addDaysToInput(checkIn, 1)}
                  value={checkOut}
                  onChange={(e) => setCheckOut(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="detail-guests">
                Guests
              </label>
              <select
                id="detail-guests"
                className="select tabular"
                value={guests}
                onChange={(e) => setGuests(Number(e.target.value))}
              >
                {[1, 2, 3, 4].map((num) => (
                  <option key={num} value={num}>
                    {num} {num === 1 ? 'Guest' : 'Guests'}
                  </option>
                ))}
              </select>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="detail-room-select">
                Selected Room
              </label>
              <select
                id="detail-room-select"
                className="select"
                value={selectedRoom?._id || ''}
                onChange={(e) => setSelectedRoomId(e.target.value)}
              >
                {hotel.roomTypes.map((r) => (
                  <option key={r._id} value={r._id} disabled={r.availableRooms <= 0}>
                    {r.name} ({r.availableRooms} open)
                  </option>
                ))}
              </select>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="special-requests">
                Special Requests (Optional)
              </label>
              <textarea
                id="special-requests"
                className="textarea"
                style={{ minHeight: '68px' }}
                placeholder="Arrival window or room preferences"
                value={specialRequests}
                onChange={(e) => setSpecialRequests(e.target.value)}
              />
            </div>

            {pricing && (
              <div className="price-breakdown tabular">
                <div className="price-row">
                  <span>
                    {formatCurrency(pricing.nightlyRate)} x {nights}{' '}
                    {nights === 1 ? 'night' : 'nights'}
                  </span>
                  <span>{formatCurrency(pricing.roomSubtotal)}</span>
                </div>
                {pricing.discountAmount > 0 && (
                  <div className="price-row" style={{ color: 'var(--accent)' }}>
                    <span>Offer ({pricing.discountPercent}% off)</span>
                    <span>-{formatCurrency(pricing.discountAmount)}</span>
                  </div>
                )}
                <div className="price-row">
                  <span>Taxes & fees ({Math.round(pricing.taxRate * 100)}%)</span>
                  <span>{formatCurrency(pricing.taxesAndFees)}</span>
                </div>
                <div className="price-row total">
                  <span>Total (No hidden fees)</span>
                  <span>{formatCurrency(pricing.totalPrice)}</span>
                </div>
              </div>
            )}

            {bookingError && <div className="alert alert-error">{bookingError}</div>}

            <button
              type="submit"
              className="btn btn-primary btn-full"
              disabled={submitting || !selectedRoom || selectedRoom.availableRooms <= 0 || nights < 1}
            >
              {submitting
                ? 'Confirming Reservation...'
                : user
                  ? 'Confirm Direct Booking'
                  : 'Sign In to Book'}
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
}
