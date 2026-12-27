/**
 * The app's maskSensitive (src/domain/privacy/mask.ts) again on the server, so contact details
 * and chat names never reach the AI even if a phone misses them. Copied exactly; the contract
 * test checks both give the same result.
 *
 * Cleans pasted chats before they go anywhere. Friends and partners in a chat haven't agreed to
 * share their names, numbers, emails, links or handles, and untangling the situation doesn't need them.
 */
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
// Web addresses, with or without "https://": a link to a profile, a shared document or a map says
// who or where someone is.
const LINK =
  /\b(?:https?:\/\/|www\.)[^\s<>"“”]*[^\s<>"“”.,;:!?)\]'’]|\b(?:[a-z0-9-]+\.)+(?:com|net|org|me|co|io|gg|app|uk|us|ly|be|tv|link)\/[^\s<>"“”]*[^\s<>"“”.,;:!?)\]'’]/gi;
// "@riya_k", at the start or after a space or bracket.
const HANDLE = /(^|[\s("“'‘[:,])@[a-z_](?:[\w.]{0,28}\w)/gi;
// A date on its own is kept, because when something happened matters. Then a US Social Security
// number, and anything else shaped like a phone, card or account number.
const DATE_OR_NUMBER =
  /\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}[.-]\d{1,2}[.-](?:\d{4}|\d{2})\b(?![ .-]?\d)|\b\d{3}-\d{2}-\d{4}\b|\+?\(?\d(?:[ \t\u00a0\u2009\u202f().\-\u2010-\u2015]*\d){6,}/g;
const DATE = /^(?:\d{4}-\d{2}-\d{2}|\d{1,2}[.-]\d{1,2}[.-](?:\d{4}|\d{2}))$/;
const SSN = /^\d{3}-\d{2}-\d{4}$/;

/** Ten digits or more, or eight or more after a "+", is someone's number, not an amount. */
function maskNumber(found: string): string {
  if (DATE.test(found)) {
    return found;
  }
  const digits = found.replace(/\D/g, '').length;
  return digits >= 10 || (found.startsWith('+') && digits >= 8) || SSN.test(found)
    ? '[number]'
    : found;
}

// A chat line's sender, with WhatsApp's optional timestamp in front:
// "[10/12/26, 9:41 PM] Riya: hey", "10/12/26, 9:41 pm - Riya: hey" or "Riya: hey".
const SENDER =
  /^(\s*(?:\[[^\]\n]{4,30}\]\s*|\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4},?\s+\d{1,2}:\d{2}(?:\s?[ap]\.?m\.?)?\s*-\s*)?)([^:\n[\]]{1,30}?):\s/gim;
const SELF = /^(you|me|myself|main)$/i;

/** Replaces the names of people in a pasted chat with "Them", keeping the person's own lines. */
export function maskNames(text: string): string {
  return text.replace(SENDER, (match, prefix: string, sender: string) =>
    SELF.test(sender.trim()) ? match : `${prefix}Them: `,
  );
}

export function maskSensitive(text: string): string {
  return maskNames(text)
    .replace(EMAIL, '[email]')
    .replace(LINK, '[link]')
    .replace(HANDLE, '$1[handle]')
    .replace(DATE_OR_NUMBER, maskNumber);
}
