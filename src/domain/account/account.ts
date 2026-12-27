/** What can go wrong while signing up, logging in or resetting a password. */
export type AuthError =
  | 'invalid-email'
  | 'weak-password'
  | 'email-taken'
  | 'wrong-details'
  | 'email-not-confirmed'
  | 'too-many-tries'
  | 'offline'
  /** The person closed the Google window. Nothing to say; they just stay where they were. */
  | 'cancelled'
  /** Google sign-in can't open here, such as in Expo Go or with pop-ups blocked. */
  | 'google-unavailable'
  /** Deleting an account needs a fresh log-in, so a stolen session can't do it. */
  | 'needs-recent-login'
  /** Some of the account is already deleted, but not all of it. Deleting again finishes it. */
  | 'delete-unfinished'
  | 'unknown';

export const PASSWORD_MIN_LENGTH = 8;

/** A plain check, so a typo is caught before anything is sent. The email itself confirms the rest. */
export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function isStrongEnough(password: string): boolean {
  return password.length >= PASSWORD_MIN_LENGTH && /\S/.test(password);
}

/** Emails are compared and sent without stray spaces or capitals. */
export const cleanEmail = (email: string) => email.trim().toLowerCase();

export const ADULT_AGE = 18;

/** How many months ago a birth month was. */
const monthsSince = (year: number, month: number, now: Date) =>
  (now.getFullYear() - year) * 12 + (now.getMonth() + 1 - month);

/**
 * Whether the month and year alone can't say: someone born in this month 18 years ago may have had
 * their birthday already, or not yet. Only they are asked for the day.
 */
export function needsBirthDay(birthYear: number, birthMonth: number, now: Date = new Date()) {
  return monthsSince(birthYear, birthMonth, now) === ADULT_AGE * 12;
}

/**
 * Whether someone born then is 18 or older on `now`, from the day of their 18th birthday. The day
 * matters only when `needsBirthDay` says so, and without it the answer is no. The birthday itself
 * is never kept; only the outcome is.
 */
export function isAdult(
  birthYear: number,
  birthMonth: number,
  birthDay: number | null,
  now: Date = new Date(),
): boolean {
  if (needsBirthDay(birthYear, birthMonth, now)) {
    return birthDay !== null && now.getDate() >= birthDay;
  }
  return monthsSince(birthYear, birthMonth, now) > ADULT_AGE * 12;
}

/** A day that month really had, so the 31st of June is caught. */
export function isRealDay(year: number, month: number, day: number): boolean {
  return Number.isInteger(day) && day >= 1 && day <= new Date(year, month, 0).getDate();
}

/** A birth year that could be real, so a typo like 19995 is caught. */
export function isPlausibleBirthYear(year: number, now: Date = new Date()): boolean {
  return Number.isInteger(year) && year >= now.getFullYear() - 120 && year <= now.getFullYear();
}
