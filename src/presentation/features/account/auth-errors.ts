import type { AuthError } from '@/domain/account/account';
import { PASSWORD_MIN_LENGTH } from '@/domain/account/account';

/** What went wrong, said calmly, with what to do next. */
export const AUTH_ERROR_TEXT: Record<AuthError, string> = {
  'invalid-email': 'That email doesn’t look quite right. Check it and try again.',
  'weak-password': `Use at least ${PASSWORD_MIN_LENGTH} characters for your password.`,
  'email-taken': 'There’s already an account with this email. Try logging in instead.',
  'wrong-details': 'That email and password don’t match. Try again, or reset your password.',
  'email-not-confirmed': 'Your email isn’t confirmed yet. Tap the link we sent, then try again.',
  'too-many-tries': 'That’s a lot of tries. Wait a minute, then try again.',
  offline: 'We couldn’t connect. Check your internet, then try again.',
  cancelled: 'Google sign-in was closed before it finished.',
  'needs-recent-login':
    'For your safety, log out and log back in, then delete your account straight away.',
  'delete-unfinished':
    'Your account isn’t fully deleted yet. Check your internet, then tap Delete my account again to finish.',
  'google-unavailable':
    'Google sign-in can’t open here. Use your email instead, or try again later.',
  unknown: 'Something went wrong on our side. Please try again.',
};
