/**
 * Runs the reads and writes of one value in the order they were asked for. Sealing takes a moment,
 * so without this an older write could land last, and bring back something just deleted.
 */
export function createQueues() {
  const queues = new Map<string, Promise<unknown>>();
  return function inOrder<T>(name: string, task: () => Promise<T>): Promise<T> {
    const run = (queues.get(name) ?? Promise.resolve()).then(task, task);
    queues.set(name, run);
    return run;
  };
}
