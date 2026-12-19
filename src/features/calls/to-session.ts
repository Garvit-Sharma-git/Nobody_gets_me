import type { Call } from '@/features/calls/types';
import { chatGuide } from '@/features/reflect/guide';
import { useSessionStore } from '@/features/reflect/session-store';

/**
 * Opens a call's conversation in the chat, where it was left: often at the Clarity Card, ready
 * to look over and save. Words heard just before the call ended get their answer here. A call
 * where crisis words came up never becomes a card. It replaces whatever was in the chat.
 */
export async function openCallInChat(call: Call): Promise<boolean> {
  if (call.concern) {
    return false;
  }
  if (call.snapshot) {
    useSessionStore.getState().restore(call.snapshot);
  } else if (call.session?.text) {
    await chatGuide.resumeFrom({ callId: call.id, ...call.session });
  } else if (!call.pending) {
    return false;
  } else {
    useSessionStore.getState().begin(call.id);
    chatGuide.openConversation();
  }
  if (call.pending) {
    await chatGuide.reply(call.pending);
  }
  return true;
}
