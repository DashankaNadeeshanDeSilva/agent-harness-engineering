import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fmtInt, fmtPct, fmtUsd, fmtMetric } from './format.js';

test('format', () => {
  assert.deepEqual([fmtInt(1900), fmtInt(0), fmtPct(0.314), fmtUsd(0.0123), fmtUsd(12)], ['1,900', '0', '31%', '$0.012', '$12.00']);
});

test('fmtInt groups thousands and rounds', () => {
  assert.deepEqual([fmtInt(1234567), fmtInt(999), fmtInt(1000), fmtInt(-1900), fmtInt(12.6)], ['1,234,567', '999', '1,000', '-1,900', '13']);
});

test('fmtPct rounds to a whole percent', () => {
  assert.deepEqual([fmtPct(0), fmtPct(1), fmtPct(0.005), fmtPct(1.234)], ['0%', '100%', '1%', '123%']);
});

test('fmtUsd: three decimals under one dollar, two otherwise, thousands grouped', () => {
  assert.deepEqual([fmtUsd(0), fmtUsd(0.5), fmtUsd(1), fmtUsd(1234.5), fmtUsd(0.9999), fmtUsd(-0.25)], ['$0.000', '$0.500', '$1.00', '$1,234.50', '$1.00', '-$0.250']);
});

test('formatters show a dash for a value that is not a finite number', () => {
  for (const v of [NaN, Infinity, undefined, null, '12'])
    assert.deepEqual([fmtInt(v), fmtPct(v), fmtUsd(v)], ['—', '—', '—'], String(v));
});

test('fmtMetric picks the formatter by format', () => {
  assert.deepEqual([fmtMetric(1900, 'int'), fmtMetric(0.314, 'pct'), fmtMetric(12, 'usd'), fmtMetric(1900, undefined)], ['1,900', '31%', '$12.00', '1,900']);
});
