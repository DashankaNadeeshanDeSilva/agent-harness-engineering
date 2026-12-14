// Number formatting for every number the course shows. Fixed en-US style, so output
// does not depend on the browser's locale.

const DASH = '—';

function finite(n) {
  return typeof n === 'number' && Number.isFinite(n);
}

function group(digits) {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

export function fmtInt(n) {
  if (!finite(n)) return DASH;
  const r = Math.round(n);
  return (r < 0 ? '-' : '') + group(String(Math.abs(r)));
}

export function fmtPct(x) {
  if (!finite(x)) return DASH;
  return fmtInt(x * 100) + '%';
}

// Three decimals under one dollar, two otherwise.
export function fmtUsd(x) {
  if (!finite(x)) return DASH;
  const abs = Math.abs(x);
  const sign = x < 0 && abs.toFixed(3) !== '0.000' ? '-' : '';
  const text = Number(abs.toFixed(3)) < 1 ? abs.toFixed(3) : abs.toFixed(2);
  const [whole, frac] = text.split('.');
  return sign + '$' + group(whole) + '.' + frac;
}

export function fmtMetric(value, format) {
  if (format === 'pct') return fmtPct(value);
  if (format === 'usd') return fmtUsd(value);
  return fmtInt(value);
}
