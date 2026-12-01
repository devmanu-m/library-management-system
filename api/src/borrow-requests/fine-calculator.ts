const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Fine for a book returned after its due date.
 * - On time or early: 0.
 * - Late: every started day counts as a full day (1 hour late = 1 day).
 * - The result is rounded to 2 decimal places.
 * Pure function: no database, no clock, so it is easy to test.
 */
export function calculateFine(dueDate: Date, returnDate: Date, ratePerDay: number): number {
  if (Number.isNaN(dueDate.getTime()) || Number.isNaN(returnDate.getTime())) {
    throw new RangeError('dueDate and returnDate must be valid dates');
  }
  if (!Number.isFinite(ratePerDay) || ratePerDay < 0) {
    throw new RangeError('ratePerDay must be a number that is zero or more');
  }

  const lateMs = returnDate.getTime() - dueDate.getTime();
  if (lateMs <= 0) {
    return 0;
  }

  const daysLate = Math.ceil(lateMs / MS_PER_DAY);
  return Math.round(daysLate * ratePerDay * 100) / 100;
}