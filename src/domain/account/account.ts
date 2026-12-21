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

/**
 * Whether someone born in this month and year is 18 or older on `now`. Only the month is asked,
 * so someone whose 18th birthday falls this month counts as 18. The birthday itself is never
 * kept; only the outcome is.
 */
export function isAdult(birthYear: number, birthMonth: number, now: Date = new Date()): boolean {
  const months = (now.getFullYear() - birthYear) * 12 + (now.getMonth() + 1 - birthMonth);
  return months >= ADULT_AGE * 12;
}

/** A birth year that could be real, so a typo like 19995 is caught. */
export function isPlausibleBirthYear(year: number, now: Date = new Date()): boolean {
  return Number.isInteger(year) && year >= now.getFullYear() - 120 && year <= now.getFullYear();
}
