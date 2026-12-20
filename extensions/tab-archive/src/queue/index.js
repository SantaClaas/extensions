/**
 * Creates a queue that runs asynchronous tasks one at a time, in the order they were added. The
 * background script runs every change to stored data through one queue, so a sweep and a popup
 * request can't both read the archive, change it and write back over each other.
 *
 * @returns {<T>(task: () => Promise<T>) => Promise<T>} Adds a task and resolves or rejects with
 *   its result once every earlier task has finished. A failed task doesn't stop later ones.
 */
export function create() {
  /** @type {Promise<unknown>} */
  let tail = Promise.resolve();

  return (task) => {
    const result = tail.then(task);

    // The next task waits for this one either way; its failure is reported through `result`.
    tail = result.catch(() => undefined);

    return result;
  };
}
