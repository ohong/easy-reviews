import "server-only";

/**
 * Coalesce concurrent in-flight async calls sharing the same key so only one
 * upstream call / write runs at a time, and every concurrent caller receives
 * the same resolved result. Rejections clear the slot immediately so retries
 * can try again.
 */
export function createSingleFlight<T>() {
  const inflight = new Map<string, Promise<T>>();

  return function run(key: string, work: () => Promise<T>): Promise<T> {
    const existing = inflight.get(key);
    if (existing) return existing;

    const promise = work().finally(() => {
      if (inflight.get(key) === promise) {
        inflight.delete(key);
      }
    });
    inflight.set(key, promise);
    return promise;
  };
}
