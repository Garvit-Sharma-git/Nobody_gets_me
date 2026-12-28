import type { AccountDetails, ServerCounts } from '@/domain/privacy/export';

/** What's held about the signed-in person away from this phone, for their own copy of it. */
export interface HeldElsewhere {
  /** Null when nobody is signed in. */
  account(): AccountDetails | null;
  /** The AI Worker's counts. Fails when it can't be reached. */
  counts(): Promise<ServerCounts>;
}

/** Hands a file to the person, to keep wherever they choose. */
export interface FileHandover {
  /** Resolves once it has been offered; whether they kept it is theirs to know. */
  offer(name: string, contents: string, mimeType: string): Promise<void>;
  /** Removes any copy the app still has. */
  clear(): void;
}
