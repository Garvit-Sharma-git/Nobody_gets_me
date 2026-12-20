import type { VoiceStyle } from '@/domain/calls/types';

export type Hearing = {
  /** Stops listening and keeps what was said. */
  stop: () => void;
  /** Stops listening and throws away what was said. */
  abort: () => void;
};

export type ListenHandlers = {
  /** Everything heard so far, as the person speaks. */
  onText: (text: string) => void;
  /** The final words, once, and whether listening stopped almost at once. */
  onEnd: (text: string, quick: boolean) => void;
  onError: (code: string) => void;
};

/** Turns speech into text with the phone's own recognizer. Nothing is recorded. */
export interface SpeechListener {
  /** Whether this phone can turn speech into text. */
  canListen(): Promise<boolean>;
  /** Asks once for the microphone and speech recognition. */
  allowListening(): Promise<boolean>;
  /** Listens until stopped. Null when the phone can't. */
  listen(handlers: ListenHandlers): Promise<Hearing | null>;
  /** Sends the sound to the loudspeaker or the earpiece. False where it can't move. */
  routeAudio(loud: boolean): boolean;
  /** Gives the phone's audio back. */
  releaseAudio(): void;
}

/** Says the guide's lines aloud, in one of the phone's own voices. */
export interface SpeechVoice {
  /** `onDone` also runs if the phone can't speak, so a call never gets stuck. */
  speakAs(style: VoiceStyle, text: string, onDone?: () => void, volume?: number): Promise<void>;
  stopSpeaking(): void;
}
