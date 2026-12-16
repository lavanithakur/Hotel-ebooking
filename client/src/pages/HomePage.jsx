import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import HotelImage from '../components/HotelImage';
import { FacilityIcon, LocateIcon, MapPinIcon, StarIcon } from '../components/Icons';
import {
  addDaysToInput,
  calculateNightsBetween,
  getTodayInputValue
} from '../utils/dateUtils';
import { formatCurrency } from '../utils/formatters';

const FACILITY_OPTIONS = [
  'Wi-Fi',
  'Breakfast',
  'Parking',
  'Pool',
  'Gym',
  'Restaurant',
  'Workspace'
];

export default function HomePage() {
  const defaultCheckIn = addDaysToInput(getTodayInputValue(), 3);
  const defaultCheckOut = addDaysToInput(defaultCheckIn, 3);

  const [city, setCity] = useState('');
  const [checkIn, setCheckIn] = useState(defaultCheckIn);
  const [checkOut, setCheckOut] = useState(defaultCheckOut);
  const [nights, setNights] = useState(3);
  const [guests, setGuests] = useState(2);
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [minRating, setMinRating] = useState('');
  const [areaTier, setAreaTier] = useState('');
  const [selectedFacilities, setSelectedFacilities] = useState([]);
  const [activeOffersOnly, setActiveOffersOnly] = useState(false);
  const [sort, setSort] = useState('rating_desc');

  const [userCoords, setUserCoords] = useState(null);
  const [radiusKm, setRadiusKm] = useState('10');
  const [locating, setLocating] = useState(false);
  const [locationNotice, setLocationNotice] = useState('');

  const [hotels, setHotels] = useState([]);
  const [cities, setCities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function fetchHotels(overrideFilters = null) {
    setLoading(true);
    setError('');
    try {
      const f = overrideFilters || {
        city,
        checkIn,
        checkOut,
        guests,
        minPrice,
        maxPrice,
        minRating,
        areaTier,
        selectedFacilities,
        activeOffersOnly,
        sort,
        userCoords,
        radiusKm
      };

      const params = {
        guests: f.guests || 1,
        sort: f.sort
      };
      if (f.city.trim()) params.city = f.city.trim();
      if (f.checkIn && f.checkOut) {
        params.checkIn = f.checkIn;
        params.checkOut = f.checkOut;
      }
      if (f.minPrice !== '') params.minPrice = f.minPrice;
      if (f.maxPrice !== '') params.maxPrice = f.maxPrice;
      if (f.minRating !== '') params.minRating = f.minRating;
      if (f.areaTier) params.areaTier = f.areaTier;
      if (f.selectedFacilities.length > 0) {
        params.facilities = f.selectedFacilities.join(',');
      }
      if (f.activeOffersOnly) {
        params.activeOffers = 'true';
      }
      if (f.userCoords) {
        params.lat = f.userCoords.lat;
        params.lng = f.userCoords.lng;
        params.radiusKm = f.radiusKm || '10';
      }

      const res = await api.get('/hotels', { params });
      setHotels(res.data.hotels);
      if (res.data.meta?.cities) {
        setCities(res.data.meta.cities);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load properties');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchHotels();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sort, selectedFacilities, activeOffersOnly, minRating, areaTier, radiusKm, userCoords]);

  function handleCheckInChange(nextCheckIn) {
    setCheckIn(nextCheckIn);
    const updatedOut = addDaysToInput(nextCheckIn, Math.max(1, Number(nights) || 1));
    setCheckOut(updatedOut);
  }

  function handleCheckOutChange(nextCheckOut) {
    setCheckOut(nextCheckOut);
    const computedNights = calculateNightsBetween(checkIn, nextCheckOut);
    if (computedNights > 0) {
      setNights(computedNights);
    }
  }

  function handleNightsChange(value) {
    const num = Math.max(1, Math.min(30, Number(value) || 1));
    setNights(num);
    if (checkIn) {
      setCheckOut(addDaysToInput(checkIn, num));
    }
  }

  function toggleFacility(facility) {
    setSelectedFacilities((prev) =>
      prev.includes(facility) ? prev.filter((item) => item !== facility) : [...prev, facility]
    );
  }

  function handleUseMyLocation() {
    setLocationNotice('');
    if (!navigator.geolocation) {
      setLocationNotice('Geolocation is not supported by this browser. Enter a city name instead.');
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords = {
          lat: position.coords.latitude,
          lng: position.coords.longitude
        };
        setCity('');
        setRadiusKm('10');
        setUserCoords(coords);
        setSort('nearby_best');
        setLocationNotice(
          'Showing local hotels within 10 km of your location (from affordable to posh areas).'
        );
        setLocating(false);
      },
      () => {
        setLocationNotice(
          'Location permission was declined or unavailable. Search by city name or select a city above.'
        );
        setLocating(false);
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  }

  function clearLocationSearch() {
    setUserCoords(null);
    setRadiusKm('10');
    setLocationNotice('');
    if (sort === 'nearby' || sort === 'nearby_best') {
      setSort('rating_desc');
    }
  }

  function handleSearchSubmit(e) {
    e.preventDefault();
    fetchHotels();
  }

  function handleResetFilters() {
    const reset = {
      city: '',
      checkIn: defaultCheckIn,
      checkOut: defaultCheckOut,
      guests: 2,
      minPrice: '',
      maxPrice: '',
      minRating: '',
      areaTier: '',
      selectedFacilities: [],
      activeOffersOnly: false,
      sort: 'rating_desc',
      userCoords: null,
      radiusKm: '10'
    };
    setCity(reset.city);
    setCheckIn(reset.checkIn);
    setCheckOut(reset.checkOut);
    setNights(3);
    setGuests(reset.guests);
    setMinPrice(reset.minPrice);
    setMaxPrice(reset.maxPrice);
    setMinRating(reset.minRating);
    setAreaTier(reset.areaTier);
    setSelectedFacilities(reset.selectedFacilities);
    setActiveOffersOnly(reset.activeOffersOnly);
    setSort(reset.sort);
    setUserCoords(null);
    setRadiusKm('10');
    setLocationNotice('');
    fetchHotels(reset);
  }

  return (
    <div>
      <section className="directory-banner">
        <div className="container">
          <div className="directory-title-row">
            <div>
              <h1 className="directory-title">Find Top-Rated Nearby Hotels</h1>
              <p className="directory-subtitle">
                Search by location or city, compare verified guest ratings and reviews, and book directly in INR.
              </p>
            </div>
            <div className="directory-stats tabular">
              {hotels.length} {hotels.length === 1 ? 'property' : 'properties'} across {cities.length}{' '}
              {cities.length === 1 ? 'city' : 'cities'}
            </div>
          </div>

          <form className="search-bar-grid" onSubmit={handleSearchSubmit}>
            <div className="field-group">
              <label className="field-label" htmlFor="search-city">
                City, Area, or Property
              </label>
              <div className="search-city-row">
                <input
                  id="search-city"
                  list="city-options"
                  className="input"
                  type="text"
                  placeholder="Mumbai, Bengaluru, Delhi, Goa..."
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                />
                <button
                  type="button"
                  className={`btn btn-sm ${userCoords ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={userCoords ? clearLocationSearch : handleUseMyLocation}
                  disabled={locating}
                  title="Search hotels near your current location"
                >
                  <LocateIcon size={14} />
                  <span>{locating ? 'Locating...' : userCoords ? 'Clear GPS' : 'Near Me'}</span>
                </button>
              </div>
              <datalist id="city-options">
                {cities.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="search-checkin">
                Check-in
              </label>
              <input
                id="search-checkin"
                className="input tabular"
                type="date"
                min={getTodayInputValue()}
                value={checkIn}
                onChange={(e) => handleCheckInChange(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="search-checkout">
                Check-out
              </label>
              <input
                id="search-checkout"
                className="input tabular"
                type="date"
                min={addDaysToInput(checkIn, 1)}
                value={checkOut}
                onChange={(e) => handleCheckOutChange(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="search-nights">
                Stay (Nights)
              </label>
              <input
                id="search-nights"
                className="input tabular"
                type="number"
                min="1"
                max="30"
                value={nights}
                onChange={(e) => handleNightsChange(e.target.value)}
              />
            </div>

            <div className="field-group">
              <label className="field-label" htmlFor="search-guests">
                Guests
              </label>
              <select
                id="search-guests"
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

            <button type="submit" className="btn btn-primary">
              Search Stays
            </button>
          </form>

          {locationNotice && (
            <div className="alert alert-success" style={{ marginTop: '12px' }}>
              {locationNotice}
            </div>
          )}
        </div>
      </section>

      <section className="container catalog-layout">
        <aside className="card filter-sidebar" aria-label="Property Filters">
          {userCoords && (
            <div className="filter-section">
              <h2 className="filter-heading">Local Distance Radius</h2>
              <select
                aria-label="Local Distance Radius"
                className="select"
                value={radiusKm}
                onChange={(e) => setRadiusKm(e.target.value)}
              >
                <option value="5">Within 5 km</option>
                <option value="10">Within 10 km (Local Area)</option>
                <option value="25">Within 25 km (Same Metro)</option>
              </select>
            </div>
          )}

          <div className="filter-section">
            <h2 className="filter-heading">Area & Price Tier</h2>
            <div className="radio-list">
              {[
                { label: 'All Tiers (Affordable to Posh)', value: '' },
                { label: 'Affordable', value: 'Affordable' },
                { label: 'Mid-Range', value: 'Mid-Range' },
                { label: 'Posh', value: 'Posh' }
              ].map((opt) => (
                <label key={opt.label} className="radio-item">
                  <input
                    type="radio"
                    name="areaTier"
                    checked={areaTier === opt.value}
                    onChange={() => setAreaTier(opt.value)}
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="filter-section">
            <h2 className="filter-heading">Guest Rating</h2>
            <div className="radio-list">
              {[
                { label: 'Any rating', value: '' },
                { label: '4.0+ stars and above', value: '4' },
                { label: '4.5+ stars and above', value: '4.5' }
              ].map((opt) => (
                <label key={opt.label} className="radio-item">
                  <input
                    type="radio"
                    name="minRating"
                    checked={minRating === opt.value}
                    onChange={() => setMinRating(opt.value)}
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="filter-section">
            <h2 className="filter-heading">Budget Per Night (INR)</h2>
            <div className="budget-row">
              <div className="field-group">
                <label className="field-label" htmlFor="min-price">
                  Min (&#8377;)
                </label>
                <input
                  id="min-price"
                  className="input tabular"
                  type="number"
                  min="0"
                  placeholder="0"
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                />
              </div>
              <div className="field-group">
                <label className="field-label" htmlFor="max-price">
                  Max (&#8377;)
                </label>
                <input
                  id="max-price"
                  className="input tabular"
                  type="number"
                  min="0"
                  placeholder="25000"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                />
              </div>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm btn-full"
              style={{ marginTop: '10px' }}
              onClick={() => fetchHotels()}
            >
              Apply Budget
            </button>
          </div>

          <div className="filter-section">
            <h2 className="filter-heading">Facilities</h2>
            <div className="checkbox-list">
              {FACILITY_OPTIONS.map((facility) => (
                <label key={facility} className="checkbox-item">
                  <input
                    type="checkbox"
                    checked={selectedFacilities.includes(facility)}
                    onChange={() => toggleFacility(facility)}
                  />
                  <FacilityIcon name={facility} size={14} />
                  <span>{facility}</span>
                </label>
              ))}
            </div>
          </div>

          <div className="filter-section">
            <h2 className="filter-heading">Promotions</h2>
            <label className="checkbox-item">
              <input
                type="checkbox"
                checked={activeOffersOnly}
                onChange={(e) => setActiveOffersOnly(e.target.checked)}
              />
              <span>Active seasonal offers only</span>
            </label>
          </div>

          <button
            type="button"
            className="btn btn-secondary btn-sm btn-full"
            onClick={handleResetFilters}
          >
            Reset All Filters
          </button>
        </aside>

        <div>
          <div className="results-toolbar">
            <div className="results-count tabular">
              {loading
                ? 'Checking availability...'
                : `Showing ${hotels.length} matching ${hotels.length === 1 ? 'property' : 'properties'} for ${nights} ${
                    nights === 1 ? 'night' : 'nights'
                  }`}
            </div>

            <div className="sort-control">
              <label className="field-label" htmlFor="sort-select">
                Sort by
              </label>
              <select
                id="sort-select"
                className="select"
                style={{ width: 'auto', minWidth: '210px' }}
                value={sort}
                onChange={(e) => setSort(e.target.value)}
              >
                {userCoords && (
                  <>
                    <option value="nearby_best">Best Rated Nearby</option>
                    <option value="nearby">Nearest Distance First</option>
                  </>
                )}
                <option value="rating_desc">Best Rated First</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
                <option value="recommended">Recommended</option>
              </select>
            </div>
          </div>

          {error && (
            <div className="alert alert-error" style={{ marginBottom: '16px' }}>
              {error}
            </div>
          )}

          {!loading && hotels.length === 0 ? (
            <div className="card card-body">
              <h3 style={{ marginTop: 0 }}>
                {userCoords
                  ? `No listed hotels within ${radiusKm} km of your location`
                  : 'No properties match your criteria'}
              </h3>
              <p style={{ color: 'var(--text-secondary)', marginBottom: '16px' }}>
                {userCoords
                  ? 'Out-of-state properties are excluded from local Near Me searches. You can switch to 25 km or search by city name.'
                  : 'Adjust your location, area tier, minimum rating, or budget ceiling to view available rooms.'}
              </p>
              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                {userCoords && Number(radiusKm) < 25 && (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => setRadiusKm('25')}
                  >
                    Expand to 25 km
                  </button>
                )}
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleResetFilters}>
                  Clear Filters
                </button>
              </div>
            </div>
          ) : (
            <div className="hotel-grid">
              {hotels.map((hotel) => {
                const detailQuery = new URLSearchParams({
                  checkIn,
                  checkOut,
                  guests: String(guests)
                }).toString();

                return (
                  <article key={hotel._id} className="card hotel-card">
                    <div className="hotel-card-media">
                      <HotelImage src={hotel.imageUrl} alt={hotel.name} />
                      {hotel.offer?.active && hotel.offer.discountPercent > 0 && (
                        <span className="hotel-offer-tag">
                          {hotel.offer.discountPercent}% Off: {hotel.offer.title}
                        </span>
                      )}
                    </div>

                    <div className="hotel-card-content">
                      <div className="hotel-card-top">
                        <div>
                          <div className="hotel-city">
                            {hotel.city}
                            {hotel.state ? `, ${hotel.state}` : ''}
                            {hotel.distanceKm !== null && hotel.distanceKm !== undefined && (
                              <span className="tabular" style={{ color: 'var(--text-muted)', fontWeight: 500 }}>
                                {' '}
                                | {hotel.distanceKm} km away
                              </span>
                            )}
                          </div>
                          <h3 className="hotel-name">{hotel.name}</h3>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '5px' }}>
                          <div className="rating-box tabular">
                            <StarIcon size={13} filled={hotel.reviewCount > 0} />
                            <span>
                              {hotel.reviewCount > 0
                                ? `${hotel.ratingAverage.toFixed(1)} (${hotel.reviewCount})`
                                : 'New'}
                            </span>
                          </div>
                          {hotel.areaTier && (
                            <span className="badge badge-neutral">{hotel.areaTier}</span>
                          )}
                        </div>
                      </div>

                      <p className="hotel-address">
                        <MapPinIcon size={13} /> {hotel.address}
                      </p>

                      {hotel.latestReview && (
                        <div className="review-excerpt-box">
                          <div className="review-excerpt-title">
                            "{hotel.latestReview.title}"
                          </div>
                          <div>
                            {hotel.latestReview.userName} ({hotel.latestReview.rating}/5)
                          </div>
                        </div>
                      )}

                      <div className="facility-chips">
                        {hotel.facilities.slice(0, 5).map((facility) => (
                          <span key={facility} className="facility-chip">
                            <FacilityIcon name={facility} size={13} />
                            {facility}
                          </span>
                        ))}
                      </div>

                      <div className="hotel-card-footer">
                        <div>
                          {hotel.offer?.active && hotel.offer.discountPercent > 0 && (
                            <div className="price-block-original tabular">
                              {formatCurrency(hotel.startingPricePerNight)} / night
                            </div>
                          )}
                          <div className="price-block-main tabular">
                            {formatCurrency(hotel.effectiveStartingPricePerNight)}{' '}
                            <span className="price-block-unit">/ night</span>
                          </div>
                          {hotel.estimatedStayTotal && (
                            <div className="price-block-sub tabular">
                              Est. {formatCurrency(hotel.estimatedStayTotal)} total incl. taxes ({hotel.availableUnitsForStay} rooms open)
                            </div>
                          )}
                        </div>

                        <Link
                          to={`/hotels/${hotel._id}?${detailQuery}`}
                          className="btn btn-primary btn-sm"
                        >
                          View & Rate
                        </Link>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
