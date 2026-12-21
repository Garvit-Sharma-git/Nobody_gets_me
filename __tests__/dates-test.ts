import { friendlyDate, friendlyDay, greeting, timeGroup } from '@/presentation/lib/dates';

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

describe('greeting', () => {
  test('follows the hour', () => {
    expect(greeting(new Date(2026, 11, 14, 8, 0))).toBe('Good morning.');
    expect(greeting(new Date(2026, 11, 14, 13, 0))).toBe('Good afternoon.');
    expect(greeting(new Date(2026, 11, 14, 19, 0))).toBe('Good evening.');
    expect(greeting(new Date(2026, 11, 14, 3, 0))).toBe('Good evening.');
    expect(greeting(new Date(2026, 11, 14, 2, 0))).toBe('Good evening.');
  });
});

describe('timeGroup', () => {
  const now = new Date(2026, 11, 14, 15, 0);

  test('sorts saved cards into this week, this month and earlier', () => {
    expect(timeGroup(new Date(2026, 11, 10, 9, 0).toISOString(), now)).toBe('This week');
    expect(timeGroup(new Date(2026, 11, 1, 9, 0).toISOString(), now)).toBe('This month');
    expect(timeGroup(new Date(2026, 9, 1, 9, 0).toISOString(), now)).toBe('Earlier');
  });
});
