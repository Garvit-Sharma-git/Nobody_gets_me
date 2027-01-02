/**
 * Answers the app can act on, sent as `{ "error": { "code", "message", ... } }`. The message
 * never repeats what someone wrote.
 */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly extra: Record<string, unknown> = {},
  ) {
    super(code);
    this.name = 'ApiError';
    this.publicMessage = message;
  }
  readonly publicMessage: string;
}

export const notSignedIn = () => new ApiError(401, 'not_signed_in', 'Sign in first.');
export const emailNotConfirmed = () =>
  new ApiError(403, 'email_not_confirmed', 'Confirm your email first.');
export const ageNotConfirmed = () =>
  new ApiError(403, 'age_not_confirmed', 'Confirm you’re 18 or older first.');
export const underAge = () => new ApiError(403, 'under_age', 'This app is for adults.');
export const ageUnknown = () =>
  new ApiError(503, 'age_unknown', 'Couldn’t check your account right now. Try again.');
export const crisis = () =>
  new ApiError(409, 'crisis', 'Show the support screen and its help lines.');
/** The free sessions are used up. A free trial never comes back, so it gives no reset date. */
export const freeLimit = (limit: number, resetsOn: string | null) =>
  new ApiError(402, 'free_limit_reached', 'The free sessions are used up.', {
    limit,
    resetsOn,
  });
/** This free session has had all its replies: the app moves on to the Clarity Card. */
export const freeReplies = (limit: number) =>
  new ApiError(402, 'free_replies_reached', 'This free session has had its replies.', { limit });
export const slowDown = () =>
  new ApiError(429, 'slow_down', 'Too many requests. Try again in a little while.');
export const aiUnavailable = () =>
  new ApiError(502, 'ai_unavailable', 'Couldn’t read this right now. Try again.');
export const aiNotConfigured = () =>
  new ApiError(503, 'ai_not_configured', 'Set the ANTHROPIC_API_KEY secret.');
export const invalidRequest = () =>
  new ApiError(400, 'invalid_request', 'That request is out of shape.');
/** Said only to an admin: everyone else is told there's nothing at that address. */
export const adminNotSetUp = () =>
  new ApiError(503, 'admin_not_set_up', 'Set the FIREBASE_ADMIN_KEY secret.');
export const adminUnavailable = () =>
  new ApiError(502, 'admin_unavailable', 'Couldn’t read the accounts right now. Try again.');
