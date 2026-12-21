/**
 * The app's maskSensitive (src/domain/privacy/mask.ts) again on the server, so contact details
 * and chat names never reach the AI even if a phone misses them. Copied exactly; the contract
 * test checks both give the same result.
 *
 * Cleans pasted chats before they go anywhere. Friends and partners in a chat haven't agreed to
 * share their names, numbers or emails, and untangling the situation doesn't need them.
 */
const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const PHONE = /(?:\+?\d{1,3}[\s-]?)?(?:\d[\s-]?){9,12}\d/g;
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
  return maskNames(text).replace(EMAIL, '[email]').replace(PHONE, '[number]');
}
