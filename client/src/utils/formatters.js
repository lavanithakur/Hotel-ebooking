export function formatCurrency(amount) {
  const value = Number(amount || 0);
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: value % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2
  }).format(value);
}

export function computeClientPricing(roomType, hotel, nights) {
  if (!roomType || !hotel || !nights || nights < 1) return null;
  const nightlyRate = Number(roomType.pricePerNight);
  const discountPercent = hotel.offer?.active ? Number(hotel.offer.discountPercent || 0) : 0;
  const discountedNightlyRate = Math.round(nightlyRate * (1 - discountPercent / 100) * 100) / 100;
  const roomSubtotal = Math.round(nightlyRate * nights * 100) / 100;
  const discountedSubtotal = Math.round(discountedNightlyRate * nights * 100) / 100;
  const discountAmount = Math.round((roomSubtotal - discountedSubtotal) * 100) / 100;
  const taxRate = typeof hotel.taxRate === 'number' ? hotel.taxRate : 0.12;
  const taxesAndFees = Math.round(discountedSubtotal * taxRate * 100) / 100;
  const totalPrice = Math.round((discountedSubtotal + taxesAndFees) * 100) / 100;

  return {
    nightlyRate,
    discountPercent,
    discountedNightlyRate,
    roomSubtotal,
    discountAmount,
    taxRate,
    taxesAndFees,
    totalPrice
  };
}
