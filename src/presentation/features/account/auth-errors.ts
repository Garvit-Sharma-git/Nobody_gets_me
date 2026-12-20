import type { AuthError } from '@/domain/account/account';
import { PASSWORD_MIN_LENGTH } from '@/domain/account/account';

/** What went wrong, said calmly, with what to do next. */
export const AUTH_ERROR_TEXT: Record<AuthError, string> = {
  'invalid-email': 'That email doesn’t look quite right. Check it and try again.',
  'weak-password': `Use at least ${PASSWORD_MIN_LENGTH} characters for your password.`,
  'email-taken': 'There’s already an account with this email. Try logging in instead.',
  'wrong-details': 'That email and password don’t match. Try again, or reset your password.',
  'email-not-confirmed': 'Confirm your email first. We’ve sent you a new code.',
  'invalid-code': 'That code didn’t work. It may have expired, so ask for a new one.',
  'too-many-tries': 'That’s a lot of tries. Wait a minute, then try again.',
  offline: 'We couldn’t connect. Check your internet, then try again.',
  cancelled: 'Google sign-in was closed before it finished.',
  unknown: 'Something went wrong on our side. Please try again.',
};
