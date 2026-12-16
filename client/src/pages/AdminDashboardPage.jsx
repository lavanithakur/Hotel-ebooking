import { useEffect, useState } from 'react';
import api from '../api/client';
import HotelImage from '../components/HotelImage';
import { CloseIcon, UploadIcon } from '../components/Icons';
import { formatReadableDate } from '../utils/dateUtils';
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

function createEmptyRoom() {
  return {
    name: '',
    description: '',
    bedType: '1 King Bed',
    sizeSqm: 28,
    maxGuests: 2,
    pricePerNight: 9500,
    totalRooms: 2,
    imageUrl: ''
  };
}

function createEmptyHotelForm() {
  return {
    name: '',
    city: '',
    state: '',
    areaTier: 'Mid-Range',
    address: '',
    coordinates: { lat: 19.076, lng: 72.8777 },
    description: '',
    basePricePerNight: 9500,
    taxRate: 0.12,
    imageUrl:
      'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1400&q=80',
    galleryUrls: [],
    facilities: ['Wi-Fi', 'Workspace'],
    offer: {
      active: false,
      title: '',
      discountPercent: 0,
      description: ''
    },
    roomTypes: [createEmptyRoom()]
  };
}

export default function AdminDashboardPage() {
  const [activeTab, setActiveTab] = useState('properties');
  const [metrics, setMetrics] = useState(null);
  const [hotels, setHotels] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // Add/Edit hotel modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingHotelId, setEditingHotelId] = useState(null);
  const [hotelForm, setHotelForm] = useState(createEmptyHotelForm());
  const [galleryUrlInput, setGalleryUrlInput] = useState('');
  const [uploadingTarget, setUploadingTarget] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  async function loadOverviewAndHotels() {
    setLoading(true);
    setError('');
    try {
      const [overviewRes, hotelsRes] = await Promise.all([
        api.get('/admin/overview'),
        api.get('/admin/hotels')
      ]);
      setMetrics(overviewRes.data.metrics);
      setHotels(hotelsRes.data.hotels);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load admin overview');
    } finally {
      setLoading(false);
    }
  }

  async function loadBookings(filterStatus = statusFilter) {
    try {
      const params = filterStatus !== 'all' ? { status: filterStatus } : {};
      const res = await api.get('/admin/bookings', { params });
      setBookings(res.data.bookings);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load reservations');
    }
  }

  useEffect(() => {
    loadOverviewAndHotels();
  }, []);

  useEffect(() => {
    loadBookings(statusFilter);
  }, [statusFilter]);

  function openCreateModal() {
    setEditingHotelId(null);
    setHotelForm(createEmptyHotelForm());
    setGalleryUrlInput('');
    setFormError('');
    setModalOpen(true);
  }

  function openEditModal(hotel) {
    setEditingHotelId(hotel._id);
    setHotelForm({
      name: hotel.name,
      city: hotel.city,
      state: hotel.state || '',
      areaTier: hotel.areaTier || 'Mid-Range',
      address: hotel.address,
      coordinates: {
        lat: hotel.coordinates?.lat ?? 19.076,
        lng: hotel.coordinates?.lng ?? 72.8777
      },
      description: hotel.description,
      basePricePerNight: hotel.basePricePerNight,
      taxRate: hotel.taxRate ?? 0.12,
      imageUrl: hotel.imageUrl,
      galleryUrls: hotel.galleryUrls || [],
      facilities: hotel.facilities || [],
      offer: {
        active: Boolean(hotel.offer?.active),
        title: hotel.offer?.title || '',
        discountPercent: hotel.offer?.discountPercent || 0,
        description: hotel.offer?.description || ''
      },
      roomTypes:
        hotel.roomTypes?.length > 0
          ? hotel.roomTypes.map((r) => ({ ...r }))
          : [createEmptyRoom()]
    });
    setFormError('');
    setModalOpen(true);
  }

  function toggleFacility(facility) {
    setHotelForm((prev) => ({
      ...prev,
      facilities: prev.facilities.includes(facility)
        ? prev.facilities.filter((f) => f !== facility)
        : [...prev.facilities, facility]
    }));
  }

  function updateRoomField(index, field, value) {
    setHotelForm((prev) => {
      const updated = prev.roomTypes.map((room, idx) =>
        idx === index ? { ...room, [field]: value } : room
      );
      return { ...prev, roomTypes: updated };
    });
  }

  function addRoomRow() {
    setHotelForm((prev) => ({
      ...prev,
      roomTypes: [...prev.roomTypes, createEmptyRoom()]
    }));
  }

  function removeRoomRow(index) {
    setHotelForm((prev) => {
      if (prev.roomTypes.length <= 1) return prev;
      return {
        ...prev,
        roomTypes: prev.roomTypes.filter((_, idx) => idx !== index)
      };
    });
  }

  function readFileAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error('Failed to read image file'));
      reader.readAsDataURL(file);
    });
  }

  async function uploadImageFile(file) {
    const dataUrl = await readFileAsDataUrl(file);
    const res = await api.post('/admin/upload', { dataUrl });
    return res.data.url;
  }

  async function handlePrimaryImageUpload(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFormError('');
    setUploadingTarget('primary');
    try {
      const url = await uploadImageFile(file);
      setHotelForm((p) => ({ ...p, imageUrl: url }));
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to upload primary image');
    } finally {
      setUploadingTarget('');
    }
  }

  async function handleGalleryFilesUpload(e) {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;
    setFormError('');
    setUploadingTarget('gallery');
    try {
      const uploadedUrls = [];
      for (const file of files) {
        const url = await uploadImageFile(file);
        uploadedUrls.push(url);
      }
      setHotelForm((p) => ({
        ...p,
        galleryUrls: [...(p.galleryUrls || []), ...uploadedUrls]
      }));
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to upload gallery image');
    } finally {
      setUploadingTarget('');
    }
  }

  function handleAddGalleryUrl() {
    const trimmed = galleryUrlInput.trim();
    if (!trimmed) return;
    setHotelForm((p) => ({
      ...p,
      galleryUrls: [...(p.galleryUrls || []), trimmed]
    }));
    setGalleryUrlInput('');
  }

  function handleRemoveGalleryImage(index) {
    setHotelForm((p) => ({
      ...p,
      galleryUrls: (p.galleryUrls || []).filter((_, idx) => idx !== index)
    }));
  }

  async function handleRoomImageUpload(index, e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setFormError('');
    setUploadingTarget(`room-${index}`);
    try {
      const url = await uploadImageFile(file);
      updateRoomField(index, 'imageUrl', url);
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to upload room image');
    } finally {
      setUploadingTarget('');
    }
  }

  async function handleSaveHotel(e) {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      if (editingHotelId) {
        await api.put(`/admin/hotels/${editingHotelId}`, hotelForm);
        setNotice(`Updated property "${hotelForm.name}".`);
      } else {
        await api.post('/admin/hotels', hotelForm);
        setNotice(`Added new property "${hotelForm.name}".`);
      }
      setModalOpen(false);
      await loadOverviewAndHotels();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Unable to save property');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteHotel(hotel) {
    setError('');
    setNotice('');
    try {
      await api.delete(`/admin/hotels/${hotel._id}`);
      setNotice(`Removed property "${hotel.name}".`);
      await loadOverviewAndHotels();
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to delete property');
    }
  }

  async function handleBookingStatusChange(bookingId, status) {
    setError('');
    setNotice('');
    try {
      await api.patch(`/admin/bookings/${bookingId}/status`, { status });
      setNotice(`Booking status updated to ${status}.`);
      await Promise.all([loadBookings(statusFilter), loadOverviewAndHotels()]);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to update booking status');
    }
  }

  return (
    <div className="container page-section">
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <h1>Hotel Administration Console</h1>
          <p>Manage property inventory, promotional rates, reservations, and live database revenue.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openCreateModal}>
          Add Property
        </button>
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

      {metrics && (
        <div className="metrics-grid">
          <div className="card metric-card">
            <div className="metric-label">Listed Properties</div>
            <div className="metric-value tabular">{metrics.listedProperties}</div>
          </div>
          <div className="card metric-card">
            <div className="metric-label">Active Bookings</div>
            <div className="metric-value tabular">{metrics.activeBookings}</div>
          </div>
          <div className="card metric-card">
            <div className="metric-label">Confirmed Revenue</div>
            <div className="metric-value tabular">{formatCurrency(metrics.confirmedRevenue)}</div>
          </div>
          <div className="card metric-card">
            <div className="metric-label">Completed Revenue</div>
            <div className="metric-value tabular">{formatCurrency(metrics.completedRevenue)}</div>
          </div>
        </div>
      )}

      <div className="tabs-bar">
        <button
          type="button"
          className={`tab-btn ${activeTab === 'properties' ? 'active' : ''}`}
          onClick={() => setActiveTab('properties')}
        >
          Properties & Room Inventory ({hotels.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === 'bookings' ? 'active' : ''}`}
          onClick={() => setActiveTab('bookings')}
        >
          Reservations & Revenue ({bookings.length})
        </button>
      </div>

      {loading ? (
        <div className="card card-body">Loading console data...</div>
      ) : activeTab === 'properties' ? (
        <div className="card table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Property</th>
                <th>Location</th>
                <th>Base Rate</th>
                <th>Room Types & Inventory</th>
                <th>Active Offer</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {hotels.map((hotel) => {
                const totalUnits = (hotel.roomTypes || []).reduce(
                  (sum, r) => sum + Number(r.totalRooms || 0),
                  0
                );
                return (
                  <tr key={hotel._id}>
                    <td>
                      <strong>{hotel.name}</strong>
                      <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                        {hotel.address}
                      </div>
                    </td>
                    <td>{hotel.city}</td>
                    <td className="tabular">{formatCurrency(hotel.basePricePerNight)} / night</td>
                    <td className="tabular">
                      {hotel.roomTypes?.length || 0} categories ({totalUnits} rooms total)
                    </td>
                    <td>
                      {hotel.offer?.active ? (
                        <span className="badge badge-accent">
                          {hotel.offer.discountPercent}% Off ({hotel.offer.title})
                        </span>
                      ) : (
                        <span className="badge badge-neutral">None</span>
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => openEditModal(hotel)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger-outline btn-sm"
                          onClick={() => handleDeleteHotel(hotel)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="card">
          <div
            style={{
              padding: '16px 20px',
              borderBottom: '1px solid var(--border-subtle)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '12px'
            }}
          >
            <strong style={{ fontSize: '15px' }}>Customer Reservations</strong>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <label className="field-label" htmlFor="booking-status-filter">
                Status
              </label>
              <select
                id="booking-status-filter"
                className="select"
                style={{ width: 'auto' }}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">All Statuses</option>
                <option value="confirmed">Confirmed</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Guest</th>
                  <th>Property & Room</th>
                  <th>Stay Dates</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Manage</th>
                </tr>
              </thead>
              <tbody>
                {bookings.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ color: 'var(--text-muted)' }}>
                      No bookings found for this status filter.
                    </td>
                  </tr>
                ) : (
                  bookings.map((b) => (
                    <tr key={b._id}>
                      <td className="tabular nowrap">
                        <strong>{b.bookingReference}</strong>
                      </td>
                      <td>
                        <div>{b.user?.name}</div>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                          {b.user?.email}
                        </div>
                      </td>
                      <td>
                        <div>{b.hotel?.name}</div>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                          {b.roomTypeName}
                        </div>
                      </td>
                      <td className="tabular nowrap">
                        <div>{formatReadableDate(b.checkIn)}</div>
                        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                          to {formatReadableDate(b.checkOut)} ({b.nights}n, {b.guests}g)
                        </div>
                      </td>
                      <td className="tabular nowrap">
                        <strong>{formatCurrency(b.pricing?.totalPrice)}</strong>
                      </td>
                      <td className="nowrap">
                        <span
                          className={`badge ${
                            b.status === 'confirmed'
                              ? 'badge-accent'
                              : b.status === 'cancelled'
                                ? 'badge-danger'
                                : 'badge-neutral'
                          }`}
                        >
                          {b.status}
                        </span>
                      </td>
                      <td className="nowrap">
                        <div style={{ display: 'flex', gap: '6px' }}>
                          {b.status === 'confirmed' && (
                            <>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                onClick={() => handleBookingStatusChange(b._id, 'completed')}
                              >
                                Complete
                              </button>
                              <button
                                type="button"
                                className="btn btn-danger-outline btn-sm"
                                onClick={() => handleBookingStatusChange(b._id, 'cancelled')}
                              >
                                Cancel
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {modalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Property Form">
          <div className="modal-panel" style={{ maxWidth: '720px' }}>
            <div className="modal-header">
              <h2 className="modal-title">
                {editingHotelId ? 'Edit Property' : 'Add New Property'}
              </h2>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
              >
                <CloseIcon />
              </button>
            </div>

            <form onSubmit={handleSaveHotel} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div className="budget-row">
                <div className="field-group">
                  <label className="field-label" htmlFor="hotel-name">
                    Hotel Name
                  </label>
                  <input
                    id="hotel-name"
                    className="input"
                    value={hotelForm.name}
                    onChange={(e) => setHotelForm((p) => ({ ...p, name: e.target.value }))}
                    required
                  />
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="hotel-city">
                    City / Location
                  </label>
                  <input
                    id="hotel-city"
                    className="input"
                    value={hotelForm.city}
                    onChange={(e) => setHotelForm((p) => ({ ...p, city: e.target.value }))}
                    required
                  />
                </div>
              </div>

              <div className="budget-row">
                <div className="field-group">
                  <label className="field-label" htmlFor="hotel-state">
                    State / Region
                  </label>
                  <input
                    id="hotel-state"
                    className="input"
                    placeholder="e.g. Delhi, Haryana, Maharashtra"
                    value={hotelForm.state || ''}
                    onChange={(e) => setHotelForm((p) => ({ ...p, state: e.target.value }))}
                  />
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="hotel-tier">
                    Area Tier
                  </label>
                  <select
                    id="hotel-tier"
                    className="select"
                    value={hotelForm.areaTier || 'Mid-Range'}
                    onChange={(e) => setHotelForm((p) => ({ ...p, areaTier: e.target.value }))}
                  >
                    <option value="Affordable">Affordable</option>
                    <option value="Mid-Range">Mid-Range</option>
                    <option value="Posh">Posh</option>
                  </select>
                </div>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="hotel-address">
                  Street Address
                </label>
                <input
                  id="hotel-address"
                  className="input"
                  value={hotelForm.address}
                  onChange={(e) => setHotelForm((p) => ({ ...p, address: e.target.value }))}
                  required
                />
              </div>

              <div className="budget-row">
                <div className="field-group">
                  <label className="field-label" htmlFor="hotel-lat">
                    Latitude
                  </label>
                  <input
                    id="hotel-lat"
                    type="number"
                    step="0.0001"
                    className="input tabular"
                    value={hotelForm.coordinates?.lat ?? ''}
                    onChange={(e) =>
                      setHotelForm((p) => ({
                        ...p,
                        coordinates: { ...p.coordinates, lat: Number(e.target.value) }
                      }))
                    }
                  />
                </div>
                <div className="field-group">
                  <label className="field-label" htmlFor="hotel-lng">
                    Longitude
                  </label>
                  <input
                    id="hotel-lng"
                    type="number"
                    step="0.0001"
                    className="input tabular"
                    value={hotelForm.coordinates?.lng ?? ''}
                    onChange={(e) =>
                      setHotelForm((p) => ({
                        ...p,
                        coordinates: { ...p.coordinates, lng: Number(e.target.value) }
                      }))
                    }
                  />
                </div>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="hotel-base-price">
                  Base Price Per Night (INR)
                </label>
                <input
                  id="hotel-base-price"
                  type="number"
                  min="1"
                  className="input tabular"
                  value={hotelForm.basePricePerNight}
                  onChange={(e) =>
                    setHotelForm((p) => ({ ...p, basePricePerNight: Number(e.target.value) }))
                  }
                  required
                />
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="hotel-image">
                  Primary Property Photo (Upload File or Enter URL)
                </label>
                <div className="image-preview-box">
                  <HotelImage
                    src={hotelForm.imageUrl}
                    alt={hotelForm.name || 'Property preview'}
                    className="image-preview-thumb"
                  />
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <div className="image-upload-row">
                      <input
                        id="hotel-image"
                        type="text"
                        className="input"
                        placeholder="https://... or upload an image file"
                        value={hotelForm.imageUrl}
                        onChange={(e) => setHotelForm((p) => ({ ...p, imageUrl: e.target.value }))}
                        required
                      />
                      <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                        <UploadIcon size={14} />
                        <span>{uploadingTarget === 'primary' ? 'Uploading...' : 'Upload Image'}</span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          className="sr-only"
                          onChange={handlePrimaryImageUpload}
                          disabled={uploadingTarget === 'primary'}
                        />
                      </label>
                    </div>
                  </div>
                </div>
              </div>

              <div className="field-group">
                <span className="field-label">Additional Gallery Photos</span>
                <div className="image-upload-row">
                  <input
                    type="text"
                    className="input"
                    placeholder="Paste additional image URL"
                    value={galleryUrlInput}
                    onChange={(e) => setGalleryUrlInput(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={handleAddGalleryUrl}
                  >
                    Add URL
                  </button>
                  <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                    <UploadIcon size={14} />
                    <span>{uploadingTarget === 'gallery' ? 'Uploading...' : 'Upload Photos'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      multiple
                      className="sr-only"
                      onChange={handleGalleryFilesUpload}
                      disabled={uploadingTarget === 'gallery'}
                    />
                  </label>
                </div>

                {(hotelForm.galleryUrls || []).length > 0 && (
                  <div className="gallery-thumb-grid">
                    {hotelForm.galleryUrls.map((url, idx) => (
                      <div key={`${url}-${idx}`} className="gallery-thumb-item">
                        <HotelImage src={url} alt={`Gallery ${idx + 1}`} />
                        <button
                          type="button"
                          className="gallery-thumb-remove"
                          onClick={() => handleRemoveGalleryImage(idx)}
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="hotel-desc">
                  Property Description
                </label>
                <textarea
                  id="hotel-desc"
                  className="textarea"
                  value={hotelForm.description}
                  onChange={(e) => setHotelForm((p) => ({ ...p, description: e.target.value }))}
                  required
                />
              </div>

              <div className="field-group">
                <span className="field-label">Facilities</span>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px' }}>
                  {FACILITY_OPTIONS.map((facility) => (
                    <label key={facility} className="checkbox-item">
                      <input
                        type="checkbox"
                        checked={hotelForm.facilities.includes(facility)}
                        onChange={() => toggleFacility(facility)}
                      />
                      <span>{facility}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div
                style={{
                  padding: '14px',
                  backgroundColor: 'var(--bg-stone)',
                  borderRadius: '4px',
                  border: '1px solid var(--border-subtle)'
                }}
              >
                <label className="checkbox-item" style={{ marginBottom: hotelForm.offer.active ? '12px' : 0 }}>
                  <input
                    type="checkbox"
                    checked={hotelForm.offer.active}
                    onChange={(e) =>
                      setHotelForm((p) => ({
                        ...p,
                        offer: { ...p.offer, active: e.target.checked }
                      }))
                    }
                  />
                  <strong>Enable Promotional Offer</strong>
                </label>

                {hotelForm.offer.active && (
                  <div className="budget-row">
                    <div className="field-group">
                      <label className="field-label" htmlFor="offer-title">
                        Offer Title
                      </label>
                      <input
                        id="offer-title"
                        className="input"
                        value={hotelForm.offer.title}
                        onChange={(e) =>
                          setHotelForm((p) => ({
                            ...p,
                            offer: { ...p.offer, title: e.target.value }
                          }))
                        }
                        required
                      />
                    </div>
                    <div className="field-group">
                      <label className="field-label" htmlFor="offer-discount">
                        Discount (%)
                      </label>
                      <input
                        id="offer-discount"
                        type="number"
                        min="1"
                        max="75"
                        className="input tabular"
                        value={hotelForm.offer.discountPercent}
                        onChange={(e) =>
                          setHotelForm((p) => ({
                            ...p,
                            offer: { ...p.offer, discountPercent: Number(e.target.value) }
                          }))
                        }
                        required
                      />
                    </div>
                  </div>
                )}
              </div>

              <div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    marginBottom: '10px'
                  }}
                >
                  <span className="field-label">Room Types & Inventory Counts</span>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={addRoomRow}>
                    Add Room Type
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {hotelForm.roomTypes.map((room, index) => (
                    <div
                      key={index}
                      style={{
                        padding: '12px',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: '4px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '10px'
                      }}
                    >
                      <div className="budget-row">
                        <div className="field-group">
                          <label className="field-label">Room Name</label>
                          <input
                            className="input"
                            value={room.name}
                            onChange={(e) => updateRoomField(index, 'name', e.target.value)}
                            required
                          />
                        </div>
                        <div className="field-group">
                          <label className="field-label">Bed Configuration</label>
                          <input
                            className="input"
                            value={room.bedType}
                            onChange={(e) => updateRoomField(index, 'bedType', e.target.value)}
                          />
                        </div>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '10px' }}>
                        <div className="field-group">
                          <label className="field-label">Price / Night</label>
                          <input
                            type="number"
                            min="1"
                            className="input tabular"
                            value={room.pricePerNight}
                            onChange={(e) =>
                              updateRoomField(index, 'pricePerNight', Number(e.target.value))
                            }
                            required
                          />
                        </div>
                        <div className="field-group">
                          <label className="field-label">Inventory Count</label>
                          <input
                            type="number"
                            min="1"
                            className="input tabular"
                            value={room.totalRooms}
                            onChange={(e) =>
                              updateRoomField(index, 'totalRooms', Number(e.target.value))
                            }
                            required
                          />
                        </div>
                        <div className="field-group">
                          <label className="field-label">Max Guests</label>
                          <input
                            type="number"
                            min="1"
                            max="12"
                            className="input tabular"
                            value={room.maxGuests}
                            onChange={(e) =>
                              updateRoomField(index, 'maxGuests', Number(e.target.value))
                            }
                            required
                          />
                        </div>
                      </div>

                      <div className="field-group">
                        <label className="field-label">Room Photo (Upload or URL)</label>
                        <div className="image-upload-row">
                          {room.imageUrl && (
                            <HotelImage
                              src={room.imageUrl}
                              alt={room.name || 'Room'}
                              className="image-preview-thumb"
                              style={{ width: '56px', height: '38px' }}
                            />
                          )}
                          <input
                            type="text"
                            className="input"
                            placeholder="Room photo URL or upload"
                            value={room.imageUrl || ''}
                            onChange={(e) => updateRoomField(index, 'imageUrl', e.target.value)}
                          />
                          <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                            <UploadIcon size={14} />
                            <span>
                              {uploadingTarget === `room-${index}` ? 'Uploading...' : 'Upload'}
                            </span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp,image/gif"
                              className="sr-only"
                              onChange={(e) => handleRoomImageUpload(index, e)}
                              disabled={uploadingTarget === `room-${index}`}
                            />
                          </label>
                        </div>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', alignItems: 'center' }}>
                        <input
                          className="input"
                          placeholder="Short room description"
                          value={room.description}
                          onChange={(e) => updateRoomField(index, 'description', e.target.value)}
                        />
                        {hotelForm.roomTypes.length > 1 && (
                          <button
                            type="button"
                            className="btn btn-danger-outline btn-sm"
                            onClick={() => removeRoomRow(index)}
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {formError && <div className="alert alert-error">{formError}</div>}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Saving...' : editingHotelId ? 'Save Property' : 'Create Property'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
