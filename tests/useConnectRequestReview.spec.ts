import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  CONNECT_REQUEST_REVIEW_PROGRESS_DELAY_MS,
  useConnectRequestReview,
} from "@/composables/useConnectRequestReview";

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
};

describe("useConnectRequestReview", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows progress only after the delay and clears it when the review settles", async () => {
    const review = useConnectRequestReview();
    const work = deferred<string>();
    const tracked = review.track(work.promise);
    expect(review.inFlight()).toBe(true);
    expect(review.reviewing.value).toBe(false);
    vi.advanceTimersByTime(CONNECT_REQUEST_REVIEW_PROGRESS_DELAY_MS - 1);
    expect(review.reviewing.value).toBe(false);
    vi.advanceTimersByTime(1);
    expect(review.reviewing.value).toBe(true);
    work.resolve("processed");
    await expect(tracked).resolves.toBe("processed");
    expect(review.reviewing.value).toBe(false);
    expect(review.inFlight()).toBe(false);
  });

  it("never shows progress for a review that finishes within the delay", async () => {
    const review = useConnectRequestReview(100);
    await review.track(Promise.resolve(1));
    vi.advanceTimersByTime(500);
    expect(review.reviewing.value).toBe(false);
  });

  it("stays visible until every tracked review settles, including failures", async () => {
    const review = useConnectRequestReview(10);
    const first = deferred<void>();
    const second = deferred<void>();
    const trackedFirst = review.track(first.promise);
    const trackedSecond = review.track(second.promise);
    vi.advanceTimersByTime(10);
    expect(review.reviewing.value).toBe(true);
    first.reject(new Error("refused"));
    await expect(trackedFirst).rejects.toThrow("refused");
    expect(review.reviewing.value).toBe(true);
    second.resolve();
    await trackedSecond;
    expect(review.reviewing.value).toBe(false);
  });

  it("forgets reviews from before a reset", async () => {
    const review = useConnectRequestReview(10);
    const stale = deferred<void>();
    const trackedStale = review.track(stale.promise);
    review.reset();
    expect(review.inFlight()).toBe(false);
    vi.advanceTimersByTime(10);
    expect(review.reviewing.value).toBe(false);

    const current = deferred<void>();
    const trackedCurrent = review.track(current.promise);
    stale.resolve();
    await trackedStale;
    // The stale review settling does not end the current one.
    expect(review.inFlight()).toBe(true);
    vi.advanceTimersByTime(10);
    expect(review.reviewing.value).toBe(true);
    current.resolve();
    await trackedCurrent;
    expect(review.reviewing.value).toBe(false);
  });
});
