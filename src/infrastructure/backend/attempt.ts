/** The step didn't answer in time. */
export class TookTooLong extends Error {}

const PAUSES_MS = [500, 1500];

/**
 * Runs one step of something that has to finish, trying again after a short wait when it fails
 * in a way that can pass. Only for steps that are harmless to repeat. A step that doesn't answer
 * in time isn't tried again, so nobody waits for minutes.
 */
export async function attempt<T>(
  step: () => Promise<T>,
  { canPass, withinMs = 12_000 }: { canPass: (error: unknown) => boolean; withinMs?: number },
): Promise<T> {
  for (let tried = 0; ; tried += 1) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        step(),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new TookTooLong()), withinMs);
        }),
      ]);
    } catch (error) {
      if (tried >= PAUSES_MS.length || error instanceof TookTooLong || !canPass(error)) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, PAUSES_MS[tried]));
    } finally {
      clearTimeout(timer);
    }
  }
}
