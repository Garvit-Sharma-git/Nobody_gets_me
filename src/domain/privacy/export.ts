import type { Call } from '@/domain/calls/types';
import { cardFromReflection, cardText } from '@/domain/cards/clarity-card';
import type { Reflection } from '@/domain/cards/types';
import { FEEDBACK_REASONS, INTERESTS, STEP_TAKEN } from '@/domain/clarity/taxonomy';
import type { Feedback } from '@/domain/feedback/types';
import type { OnboardingData } from '@/domain/onboarding/types';
import type { PlanUsage } from '@/domain/plans/plans';
import type { Preferences } from '@/domain/preferences/preferences';
import { eveningLabel } from '@/domain/reminders/evening';

/** What the sign-in provider holds about the account. */
export type AccountDetails = {
  email: string;
  emailConfirmed: boolean;
  /** From Google, when they sign in with it. The app doesn't use either. */
  name: string | null;
  photoUrl: string | null;
  /** Such as "password" or "google.com". */
  signInWith: string[];
  createdAt: string | null;
  lastLogInAt: string | null;
};

/** What the AI Worker keeps for the account: counts only. */
export type ServerCounts = {
  plan: string;
  /** The month the sessions were used in, or null when none have been counted lately. */
  month: string | null;
  sessionsUsed: number;
  /** When each recently counted session was last laid out. */
  countedSessions: { at: string; readings: number }[];
  /** Requests in the latest minute and day, which limit how fast the AI can be used. */
  requests: { period: string; count: number }[];
  /** The free trial: sessions started, each session's replies, and the running totals. */
  trial?: {
    sessionsUsed: number;
    aiRequests: number;
    voiceRequests: number;
    sessions: { at: string; replies: number }[];
  };
};

/** Everything kept about one person, in one file. The PIN and the encryption keys never go in. */
export type DataExport = {
  exportedAt: string;
  account: AccountDetails | null;
  setup: OnboardingData;
  settings: Preferences;
  /** Null when the server couldn't be reached; the file says so. */
  serverCounts: ServerCounts | null;
  sessionsOnThisPhone: PlanUsage;
  savedChats: Reflection[];
  calls: Call[];
  feedback: Feedback[];
};

/** "to-read" is plain text for people; "data" is JSON, for moving to another service. */
export type ExportFormat = 'to-read' | 'data';

export const COUNTS_MISSING =
  'Your session counts couldn’t be reached on our server, so they aren’t in this file.';

export function exportJson(data: DataExport): string {
  const note = data.serverCounts ? {} : { note: COUNTS_MISSING };
  return JSON.stringify({ app: 'Nobody Gets Me', version: 1, ...note, ...data }, null, 2);
}

const when = (iso: string) =>
  new Date(iso).toLocaleString('en-US', { dateStyle: 'long', timeStyle: 'short' });
const optional = (label: string, value: string | null | undefined) =>
  value ? `${label}\n${value}` : null;
const bullets = (items: string[]) => items.map((item) => `• ${item}`).join('\n');
const joined = (parts: (string | null)[], gap = '\n\n') => parts.filter(Boolean).join(gap);
const rule = (title: string) => `${'='.repeat(48)}\n${title}\n${'='.repeat(48)}`;
const speaker = (from: string) => (from === 'you' ? 'You' : 'Guide');

function chatText(chat: Reflection): string {
  return joined([
    `--- Saved ${when(chat.savedAt)} ---`,
    cardText(cardFromReflection(chat)),
    // The card shows one other way to see it; the rest are kept too.
    chat.perspectives.length > 1
      ? `Other perspectives\n${bullets(chat.perspectives.slice(1))}`
      : null,
    chat.unknowns.length > 0 ? `What isn’t known\n${bullets(chat.unknowns)}` : null,
    optional('A question to sit with', chat.honestQuestion),
    optional('What you wrote', chat.words.text),
    ...chat.words.answers.map((pair) => `${pair.question}\n${pair.answer}`),
    chat.conversation?.length
      ? `The conversation\n${chat.conversation.map((turn) => `${speaker(turn.from)}: ${turn.text}`).join('\n')}`
      : null,
    chat.reminder ? `Reminder\n${when(chat.reminder.at)}` : null,
    ...chat.revisits.map((revisit) =>
      joined(
        [
          `Looking back, ${when(revisit.at)}`,
          revisit.stepTaken ? `Took the next step: ${STEP_TAKEN[revisit.stepTaken].label}` : null,
          revisit.happened ? `What happened: ${revisit.happened}` : null,
          revisit.seeNow ? `How it looks now: ${revisit.seeNow}` : null,
        ],
        '\n',
      ),
    ),
    chat.resolved ? 'You marked this as settled.' : null,
  ]);
}

const callText = (call: Call) =>
  joined([
    `--- Call on ${when(call.startedAt)} ---`,
    call.lines.map((line) => `${speaker(line.speaker)}: ${line.text}`).join('\n') ||
      'Nothing was said.',
    optional('Not answered before the call ended', call.pending),
  ]);

function aboutText({ account, setup, settings, serverCounts, sessionsOnThisPhone }: DataExport) {
  const { eveningCall, callVoice } = settings;
  const lines: (string | null)[] = [
    account && `Email: ${account.email}${account.emailConfirmed ? ' (confirmed)' : ''}`,
    account?.name ? `Name, from Google: ${account.name}` : null,
    account?.photoUrl ? `Profile picture, from Google: ${account.photoUrl}` : null,
    account && account.signInWith.length > 0
      ? `Signs in with: ${account.signInWith.join(', ')}`
      : null,
    account?.createdAt ? `Account made: ${when(account.createdAt)}` : null,
    account?.lastLogInAt ? `Last log-in: ${when(account.lastLogInAt)}` : null,
    setup.adultConfirmedAt ? `Confirmed 18 or older: ${when(setup.adultConfirmedAt)}` : null,
    setup.ageBlockedAt ? `Said they were under 18: ${when(setup.ageBlockedAt)}` : null,
    setup.privacyConsent
      ? `Agreed to privacy notice ${setup.privacyConsent.version}: ${when(setup.privacyConsent.acceptedAt)}`
      : null,
    setup.safetyAcknowledgedAt
      ? `Saw that this isn’t emergency help: ${when(setup.safetyAcknowledgedAt)}`
      : null,
    setup.completedAt ? `Finished setting up: ${when(setup.completedAt)}` : null,
    `What gets stuck in your head: ${setup.interests.map((id) => INTERESTS[id].label).join(', ') || 'nothing picked'}`,
    `What helps most: ${setup.supportMode ?? 'nothing picked'}`,
    `Revisit reminders: ${settings.revisitReminders ? 'on' : 'off'}`,
    `Soft sounds: ${settings.sounds ? 'on' : 'off'}`,
    `Call voice: ${callVoice ? `${callVoice.gender}, ${callVoice.style}` : 'not picked'}`,
    `Evening call: ${eveningCall ? eveningLabel(eveningCall) : 'off'}`,
    `Animal on the one-minute pause: ${settings.pauseAnimal}`,
    `Sessions used, as this device counts them: ${sessionsOnThisPhone.used} in ${sessionsOnThisPhone.month}`,
    ...(serverCounts
      ? [
          `Plan: ${serverCounts.plan}`,
          `Sessions used, on our server: ${serverCounts.sessionsUsed}${serverCounts.month ? ` in ${serverCounts.month}` : ''}`,
          ...serverCounts.countedSessions.map((session) => `Session counted: ${when(session.at)}`),
          ...serverCounts.requests.map(
            (request) => `Requests in the latest ${request.period}: ${request.count}`,
          ),
          ...(serverCounts.trial
            ? [
                `Free trial sessions started: ${serverCounts.trial.sessionsUsed}`,
                ...serverCounts.trial.sessions.map(
                  (session) =>
                    `Free trial session: ${when(session.at)}, ${session.replies} ${session.replies === 1 ? 'reply' : 'replies'}`,
                ),
                `Free trial requests to the AI, in all: ${serverCounts.trial.aiRequests}`,
                `Free trial requests to the voice, in all: ${serverCounts.trial.voiceRequests}`,
              ]
            : []),
        ]
      : [COUNTS_MISSING]),
  ];
  return joined(lines, '\n');
}

/** The whole export as plain text, readable in anything and with nothing in it that can run. */
export function exportText(data: DataExport): string {
  const { savedChats, calls, feedback } = data;
  return `${joined([
    `Your data from Nobody Gets Me\n${when(data.exportedAt)}`,
    'This file isn’t encrypted. Keep it somewhere only you can open.',
    rule('You and your settings'),
    aboutText(data),
    rule(`Saved chats (${savedChats.length})`),
    ...savedChats.map(chatText),
    rule(`Calls (${calls.length})`),
    ...calls.map(callText),
    rule(`Feedback (${feedback.length})`),
    ...feedback.map((item) =>
      joined([`${when(item.at)}: ${FEEDBACK_REASONS[item.reason].label}`, item.note], '\n'),
    ),
  ])}\n`;
}

/** The day only, so a folder listing says nothing about what's inside. */
export const exportFileName = (format: ExportFormat, now: Date) =>
  `nobody-gets-me-${now.toISOString().slice(0, 10)}.${format === 'data' ? 'json' : 'txt'}`;
