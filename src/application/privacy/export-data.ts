import type { FileHandover, HeldElsewhere } from '@/application/ports/personal-data';
import type {
  CallsState,
  CardsState,
  FeedbackState,
  OnboardingState,
  PlansState,
  Port,
  PreferencesState,
} from '@/application/ports/state';
import {
  type DataExport,
  exportFileName,
  type ExportFormat,
  exportJson,
  exportText,
} from '@/domain/privacy/export';

export type ExportResult =
  /** `countsMissing`: everything else is in the file, which says the server couldn't be reached. */
  { ok: true; countsMissing: boolean } | { ok: false; reason: 'unreadable' | 'not-offered' };

/**
 * The person's own copy of everything kept about them: what's on this phone, their account, and
 * the server's counts. It's put together on the phone and handed straight to them.
 */
export function createExportData(from: {
  cards: Port<Pick<CardsState, 'reflections'>>;
  calls: Port<Pick<CallsState, 'calls'>>;
  feedback: Port<Pick<FeedbackState, 'items'>>;
  plans: Port<PlansState>;
  preferences: Port<PreferencesState>;
  onboarding: Port<OnboardingState>;
  /** Whether everything saved could be read. An export with chats quietly missing is worse than none. */
  readable: () => Promise<boolean>;
  elsewhere: HeldElsewhere;
  files: FileHandover;
}) {
  async function collect(now: Date): Promise<DataExport> {
    const serverCounts = await from.elsewhere.counts().catch(() => null);
    const { month, used, resetsOn } = from.plans.getState();
    const settings = from.preferences.getState();
    const setup = from.onboarding.getState();
    return {
      exportedAt: now.toISOString(),
      account: from.elsewhere.account(),
      setup: {
        adultConfirmedAt: setup.adultConfirmedAt,
        ageBlockedAt: setup.ageBlockedAt,
        privacyConsent: setup.privacyConsent,
        safetyAcknowledgedAt: setup.safetyAcknowledgedAt,
        completedAt: setup.completedAt,
        interests: setup.interests,
        supportMode: setup.supportMode,
      },
      settings: {
        revisitReminders: settings.revisitReminders,
        callVoice: settings.callVoice,
        sounds: settings.sounds,
        pauseAnimal: settings.pauseAnimal,
        eveningCall: settings.eveningCall,
      },
      serverCounts,
      sessionsOnThisPhone: { month, used, resetsOn },
      savedChats: from.cards.getState().reflections,
      calls: from.calls.getState().calls,
      feedback: from.feedback.getState().items,
    };
  }

  return async function exportData(format: ExportFormat, now = new Date()): Promise<ExportResult> {
    if (!(await from.readable())) {
      return { ok: false, reason: 'unreadable' };
    }
    try {
      const data = await collect(now);
      await from.files.offer(
        exportFileName(format, now),
        format === 'data' ? exportJson(data) : exportText(data),
        format === 'data' ? 'application/json' : 'text/plain',
      );
      return { ok: true, countsMissing: data.serverCounts === null };
    } catch {
      return { ok: false, reason: 'not-offered' };
    }
  };
}
