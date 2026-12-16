export function toDateInputValue(date) {
  const d = date instanceof Date ? date : new Date(date);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayInputValue() {
  const now = new Date();
  const utc = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  return toDateInputValue(utc);
}

export function addDaysToInput(dateStr, days) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return '';
  const next = new Date(Date.UTC(y, m - 1, d + days));
  return toDateInputValue(next);
}

export function calculateNightsBetween(checkInStr, checkOutStr) {
  if (!checkInStr || !checkOutStr) return 0;
  const [y1, m1, d1] = checkInStr.split('-').map(Number);
  const [y2, m2, d2] = checkOutStr.split('-').map(Number);
  if (!y1 || !y2) return 0;
  const start = Date.UTC(y1, m1 - 1, d1);
  const end = Date.UTC(y2, m2 - 1, d2);
  const diff = Math.round((end - start) / (24 * 60 * 60 * 1000));
  return diff > 0 ? diff : 0;
}

export function formatReadableDate(dateValue) {
  if (!dateValue) return '';
  const d = new Date(dateValue);
  return d.toLocaleDateString('en-US', {
    timeZone: 'UTC',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}
