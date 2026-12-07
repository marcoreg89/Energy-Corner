const currencyFormatter = new Intl.NumberFormat('it-IT', {
  style: 'currency',
  currency: 'EUR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const numberFormatter = new Intl.NumberFormat('it-IT', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 1,
});

const unitCostFormatter = new Intl.NumberFormat('it-IT', {
  minimumFractionDigits: 3,
  maximumFractionDigits: 3,
});

export const MONTH_LABELS_SHORT = [
  'Gen',
  'Feb',
  'Mar',
  'Apr',
  'Mag',
  'Giu',
  'Lug',
  'Ago',
  'Set',
  'Ott',
  'Nov',
  'Dic',
];

export function formatCurrency(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return currencyFormatter.format(value);
}

export function formatNumber(value, unit = '') {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return unit ? `${numberFormatter.format(value)} ${unit}` : numberFormatter.format(value);
}

export function formatUnitCost(value, utenza = 'luce') {
  if (value === null || value === undefined || Number.isNaN(value) || !Number.isFinite(value)) {
    return '—';
  }
  const unit = utenza === 'gas' ? '€/Smc' : '€/kWh';
  return `${unitCostFormatter.format(value)} ${unit}`;
}

export function formatDateShort(isoDate) {
  if (!isoDate) return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const [y, m, d] = parts;
  const monthIdx = Number(m) - 1;
  const monthName = MONTH_LABELS_SHORT[monthIdx] ?? m;
  return `${Number(d)} ${monthName} ${y}`;
}

export function formatDateRange(startIso, endIso) {
  if (!startIso) return '—';
  const sParts = startIso.split('-');
  const eParts = (endIso || startIso).split('-');
  if (sParts.length !== 3 || eParts.length !== 3) {
    return `${formatDateShort(startIso)} – ${formatDateShort(endIso)}`;
  }
  const [sy, sm, sd] = sParts;
  const [ey, em, ed] = eParts;
  const sMonth = MONTH_LABELS_SHORT[Number(sm) - 1] ?? sm;
  const eMonth = MONTH_LABELS_SHORT[Number(em) - 1] ?? em;

  if (sy === ey) {
    return `${Number(sd)} ${sMonth} – ${Number(ed)} ${eMonth} ${ey}`;
  }
  return `${Number(sd)} ${sMonth} ${sy} – ${Number(ed)} ${eMonth} ${ey}`;
}

export function formatPeriodCompact(startIso, endIso) {
  if (!startIso) return '—';
  const [sy, sm] = startIso.split('-');
  const [ey, em] = (endIso || startIso).split('-');
  const sMonth = MONTH_LABELS_SHORT[Number(sm) - 1] ?? sm;
  const eMonth = MONTH_LABELS_SHORT[Number(em) - 1] ?? em;

  if (sy === ey && sm === em) {
    return `${sMonth} ${sy}`;
  }
  if (sy === ey) {
    return `${sMonth}–${eMonth} ${sy}`;
  }
  return `${sMonth} ${sy.slice(-2)}–${eMonth} ${ey.slice(-2)}`;
}
