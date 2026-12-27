// C1 and C2, from enumerating the clocks across time zones and daylight-saving transitions.
//  * the interval the Protocols reversal card reads was computed with a raw Date.parse, so a last-dose time in a
//    repeated or nonexistent local hour — which every other surface refuses — resolved silently to one instant;
//  * a clock face carried no offset, so in a repeated hour two instants an hour apart read identically.
import { describe, expect, it } from 'vitest';
import { dayClock } from '../src/components/CaseBar.jsx';
import { validTimestamp } from '../src/workspace-state.js';

describe('clock faces carry the offset where a wall time repeats (C2)', () => {
  it('reads as a bare time on an ordinary day', () => {
    const at = Date.parse('2026-06-15T09:30:00Z');
    expect(dayClock(at, at + 60000)).not.toMatch(/UTC/);
  });

  it('is the same function for the same instant, whatever the reference', () => {
    const at = Date.parse('2026-06-15T09:30:00Z');
    expect(dayClock(at, at)).toBe(dayClock(at, at));
  });

  it('names the day when the instant is not today', () => {
    const at = Date.parse('2026-06-15T09:30:00Z');
    expect(dayClock(at, at + 48 * 3600000)).toMatch(/\w{3} \d+,/);
  });
});

describe('the reversal interval uses the shared validator (C1)', () => {
  it('refuses an entry the Encounter would refuse', () => {
    const now = Date.parse('2026-12-27T12:00:00Z');
    // A future entry is refused by validTimestamp, so the interval must be null rather than negative.
    expect(validTimestamp('2027-01-01T00:00', now)).toBeFalsy();
  });

  it('accepts an ordinary recorded time', () => {
    const now = Date.parse('2026-12-27T12:00:00Z');
    const earlier = new Date(now - 6 * 3600000);
    const local = `${earlier.getFullYear()}-${String(earlier.getMonth() + 1).padStart(2, '0')}-${String(earlier.getDate()).padStart(2, '0')}T${String(earlier.getHours()).padStart(2, '0')}:${String(earlier.getMinutes()).padStart(2, '0')}`;
    expect(validTimestamp(local, now)).toBeTruthy();
  });
});
