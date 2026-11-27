import { readonly, ref } from "vue";

/** Ordinary requests answer sooner than this; only slow reviews show progress. */
export const CONNECT_REQUEST_REVIEW_PROGRESS_DELAY_MS = 200;

/**
 * Progress for IrohaConnect frames whose processing may include a transaction
 * review. Preload hands the review to a worker, so the window stays
 * responsive; `reviewing` turns on once a review has run for `delayMs`, and
 * `inFlight()` tells the relay reader that the session's request slot is
 * taken even before the request reaches the user.
 */
export const useConnectRequestReview = (
  delayMs = CONNECT_REQUEST_REVIEW_PROGRESS_DELAY_MS,
) => {
  const reviewing = ref(false);
  let active = 0;
  let generation = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const clearTimer = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const track = async <T>(work: Promise<T>): Promise<T> => {
    const trackedGeneration = generation;
    active += 1;
    if (timer === null && !reviewing.value) {
      timer = setTimeout(() => {
        timer = null;
        if (active > 0 && trackedGeneration === generation) {
          reviewing.value = true;
        }
      }, delayMs);
    }
    try {
      return await work;
    } finally {
      if (trackedGeneration === generation) {
        active -= 1;
        if (active === 0) {
          clearTimer();
          reviewing.value = false;
        }
      }
    }
  };

  /** Forget every tracked review, e.g. when the socket closes. */
  const reset = () => {
    generation += 1;
    active = 0;
    clearTimer();
    reviewing.value = false;
  };

  return {
    reviewing: readonly(reviewing),
    track,
    reset,
    inFlight: () => active > 0,
  };
};
