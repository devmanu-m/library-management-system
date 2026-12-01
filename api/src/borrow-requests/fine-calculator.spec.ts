import { calculateFine } from './fine-calculator';

describe('calculateFine', () => {
  const due = new Date('2026-12-01T10:00:00Z');
  const rate = 0.5;

  it('returns 0 for a return before the due date', () => {
    expect(calculateFine(due, new Date('2026-11-28T10:00:00Z'), rate)).toBe(0);
  });

  it('returns 0 for a return exactly on the due date', () => {
    expect(calculateFine(due, new Date('2026-12-01T10:00:00Z'), rate)).toBe(0);
  });

  it('charges the daily rate for each late day', () => {
    expect(calculateFine(due, new Date('2026-12-04T10:00:00Z'), rate)).toBe(1.5);
  });

  it('counts a part day as a full day', () => {
    expect(calculateFine(due, new Date('2026-12-01T10:01:00Z'), rate)).toBe(0.5);
    expect(calculateFine(due, new Date('2026-12-04T10:01:00Z'), rate)).toBe(2);
  });

  it('rounds to two decimal places', () => {
    expect(calculateFine(due, new Date('2026-12-04T10:00:00Z'), 0.333)).toBe(1);
  });

  it('rejects invalid dates and negative rates', () => {
    expect(() => calculateFine(new Date('nope'), due, rate)).toThrow(RangeError);
    expect(() => calculateFine(due, due, -1)).toThrow(RangeError);
  });
});