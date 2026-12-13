import { describe, expect, it } from 'vitest';
import { bookingBlockReason, formatPrice, toLocalInput } from './lib';

const NOW = Date.parse('2030-01-01T12:00:00Z');
const ev = (over) => ({ date: '2030-02-01T12:00:00Z', seatsAvailable: 5, ...over });

describe('bookingBlockReason', () => {
  it('allows upcoming events with seats', () => expect(bookingBlockReason(ev(), NOW)).toBeNull());
  it('blocks sold-out events', () => expect(bookingBlockReason(ev({ seatsAvailable: 0 }), NOW)).toBe('Sold out'));
  it('blocks events that already started', () =>
    expect(bookingBlockReason(ev({ date: '2029-12-31T12:00:00Z' }), NOW)).toBe('Started'));
  it('reports started before sold out', () =>
    expect(bookingBlockReason(ev({ date: '2029-12-31T12:00:00Z', seatsAvailable: 0 }), NOW)).toBe('Started'));
});

describe('formatting', () => {
  it('formats prices in rupees', () => expect(formatPrice(1500)).toContain('1,500'));
  it('round-trips datetime-local values', () => {
    const v = toLocalInput('2030-02-01T12:00:00Z');
    expect(v).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
  });
});
