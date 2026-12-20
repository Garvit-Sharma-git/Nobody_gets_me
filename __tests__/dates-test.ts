import { friendlyDate, friendlyDay } from '@/presentation/lib/dates';

describe('friendlyDate', () => {
  const now = new Date(2026, 11, 13, 15, 0);

  test('says Today and Yesterday', () => {
    expect(friendlyDate(new Date(2026, 11, 13, 9, 0).toISOString(), now)).toBe('Today');
    expect(friendlyDate(new Date(2026, 11, 12, 23, 0).toISOString(), now)).toBe('Yesterday');
  });

  test('uses a short date otherwise', () => {
    expect(friendlyDate(new Date(2026, 11, 1, 12, 0).toISOString(), now)).toBe('Dec 1');
  });
});

describe('friendlyDay', () => {
  const now = new Date(2026, 11, 14, 15, 0);

  test('says today, tomorrow, a weekday, or a date', () => {
    expect(friendlyDay(new Date(2026, 11, 14, 18, 0).toISOString(), now)).toBe('today');
    expect(friendlyDay(new Date(2026, 11, 15, 10, 0).toISOString(), now)).toBe('tomorrow');
    expect(friendlyDay(new Date(2026, 11, 17, 10, 0).toISOString(), now)).toBe('on Thursday');
    expect(friendlyDay(new Date(2026, 11, 21, 10, 0).toISOString(), now)).toBe('on Dec 21');
  });
});
