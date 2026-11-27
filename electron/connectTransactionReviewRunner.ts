import {
  boundConnectTransactionReviewError,
  CONNECT_TRANSACTION_REVIEW_WORKER_PROTOCOL,
  parseConnectTransactionReviewRequest,
  parseConnectTransactionReviewWorkerResponse,
  type ConnectTransactionReviewOutcome,
  type ConnectTransactionReviewRequest,
  type ConnectTransactionReviewWorkerResponse,
} from "./connectTransactionReviewProtocol";

/** The subset of `node:worker_threads` `Worker` the runner uses. */
export type ConnectTransactionReviewWorkerHandle = {
  postMessage(message: unknown, transferList?: readonly ArrayBuffer[]): void;
  on(event: "message", listener: (message: unknown) => void): unknown;
  on(event: "error", listener: (error: Error) => void): unknown;
  on(event: "exit", listener: (exitCode: number) => void): unknown;
  terminate(): unknown;
};

export type ConnectTransactionReviewRunnerOptions = {
  createWorker: () => ConnectTransactionReviewWorkerHandle;
  /** Hang guard for one review; the worker is discarded when it fires. */
  timeoutMs?: number;
  /** Stop an idle worker so its heap is released. */
  idleMs?: number;
  /** Reviews allowed to wait behind the running one. */
  maxQueued?: number;
  setTimer?: (callback: () => void, ms: number) => unknown;
  clearTimer?: (timer: unknown) => void;
};

/**
 * Generous next to the ~10 s a full settlement takes on an idle machine: it
 * only stops a worker that never answers.
 */
export const DEFAULT_CONNECT_TRANSACTION_REVIEW_TIMEOUT_MS = 300_000;
export const DEFAULT_CONNECT_TRANSACTION_REVIEW_IDLE_MS = 60_000;
export const DEFAULT_CONNECT_TRANSACTION_REVIEW_MAX_QUEUED = 2;
/** Old-generation heap bound for the worker; one review peaks near 0.5 GB RSS. */
export const CONNECT_TRANSACTION_REVIEW_WORKER_HEAP_MB = 2_048;

type Job = {
  id: number;
  request: ConnectTransactionReviewRequest;
  resolve: (response: ConnectTransactionReviewWorkerResponse) => void;
  reject: (error: Error) => void;
};

type ActiveWorker = {
  handle: ConnectTransactionReviewWorkerHandle;
  /** False once the worker failed, exited or was discarded. */
  live: boolean;
};

/**
 * Runs transaction reviews in one worker thread, one review at a time, so the
 * caller's thread stays responsive. A worker that errors, exits, times out or
 * answers out of protocol is discarded and its review is rejected; the next
 * review starts a fresh worker.
 */
export class ConnectTransactionReviewRunner {
  readonly #createWorker: () => ConnectTransactionReviewWorkerHandle;
  readonly #timeoutMs: number;
  readonly #idleMs: number;
  readonly #maxQueued: number;
  readonly #setTimer: (callback: () => void, ms: number) => unknown;
  readonly #clearTimer: (timer: unknown) => void;
  #worker: ActiveWorker | null = null;
  #active: { job: Job; timer: unknown; worker: ActiveWorker } | null = null;
  #queue: Job[] = [];
  #idleTimer: unknown = null;
  #nextId = 1;
  #disposed = false;

  constructor(options: ConnectTransactionReviewRunnerOptions) {
    this.#createWorker = options.createWorker;
    this.#timeoutMs =
      options.timeoutMs ?? DEFAULT_CONNECT_TRANSACTION_REVIEW_TIMEOUT_MS;
    this.#idleMs = options.idleMs ?? DEFAULT_CONNECT_TRANSACTION_REVIEW_IDLE_MS;
    this.#maxQueued =
      options.maxQueued ?? DEFAULT_CONNECT_TRANSACTION_REVIEW_MAX_QUEUED;
    this.#setTimer =
      options.setTimer ?? ((callback, ms) => setTimeout(callback, ms));
    this.#clearTimer =
      options.clearTimer ??
      ((timer) => clearTimeout(timer as ReturnType<typeof setTimeout>));
  }

  /** Review one request off this thread; resolves with the worker's reply. */
  review(input: unknown): Promise<ConnectTransactionReviewWorkerResponse> {
    if (this.#disposed) {
      return Promise.reject(
        new Error("The transaction review worker has shut down."),
      );
    }
    let request: ConnectTransactionReviewRequest;
    try {
      request = parseConnectTransactionReviewRequest(input);
    } catch (error) {
      return Promise.reject(error);
    }
    if (this.#queue.length >= this.#maxQueued) {
      return Promise.reject(
        new Error("Too many IrohaConnect transaction reviews are waiting."),
      );
    }
    const id = this.#nextId;
    this.#nextId += 1;
    return new Promise((resolve, reject) => {
      this.#queue.push({ id, request, resolve, reject });
      this.#pump();
    });
  }

  /** Reject every review and stop the worker. */
  dispose() {
    this.#disposed = true;
    const error = new Error("The transaction review worker has shut down.");
    const queued = this.#queue.splice(0);
    const active = this.#active;
    this.#active = null;
    if (active) {
      this.#clearTimer(active.timer);
      active.job.reject(error);
    }
    queued.forEach((job) => job.reject(error));
    this.#discardWorker();
  }

  #pump() {
    if (this.#active || this.#disposed) return;
    const job = this.#queue.shift();
    if (!job) {
      this.#scheduleIdleStop();
      return;
    }
    this.#cancelIdleStop();
    let worker: ActiveWorker;
    try {
      worker = this.#ensureWorker();
    } catch (error) {
      job.reject(
        new Error(
          `The transaction review worker could not start: ${
            error instanceof Error ? error.message : String(error)
          }`,
        ),
      );
      this.#pump();
      return;
    }
    const timer = this.#setTimer(() => {
      this.#failActive(
        worker,
        new Error(
          `The transaction review did not finish within ${Math.round(
            this.#timeoutMs / 1000,
          )} s.`,
        ),
      );
    }, this.#timeoutMs);
    this.#active = { job, timer, worker };
    // Transfer a private copy; the job keeps its own bytes for validation.
    const payloadBytes = Uint8Array.from(job.request.payloadBytes);
    try {
      worker.handle.postMessage(
        {
          protocol: CONNECT_TRANSACTION_REVIEW_WORKER_PROTOCOL,
          id: job.id,
          request: { ...job.request, payloadBytes },
        },
        [payloadBytes.buffer as ArrayBuffer],
      );
    } catch (error) {
      this.#failActive(
        worker,
        new Error(
          `The transaction review worker rejected the request: ${
            error instanceof Error ? error.message : String(error)
          }`,
        ),
      );
    }
  }

  #ensureWorker(): ActiveWorker {
    if (this.#worker?.live) return this.#worker;
    const handle = this.#createWorker();
    const worker: ActiveWorker = { handle, live: true };
    handle.on("message", (message) => this.#handleMessage(worker, message));
    handle.on("error", (error) =>
      this.#failActive(
        worker,
        new Error(
          `The transaction review worker failed: ${
            error instanceof Error ? error.message : String(error)
          }`,
        ),
      ),
    );
    handle.on("exit", (exitCode) =>
      this.#failActive(
        worker,
        new Error(
          `The transaction review worker stopped (exit code ${exitCode}).`,
        ),
      ),
    );
    this.#worker = worker;
    return worker;
  }

  #handleMessage(worker: ActiveWorker, message: unknown) {
    const active = this.#active;
    if (!worker.live || !active || active.worker !== worker) {
      // Nothing is waiting on this worker: it is out of protocol.
      this.#retire(worker);
      return;
    }
    let response: ConnectTransactionReviewWorkerResponse;
    try {
      response = parseConnectTransactionReviewWorkerResponse(message, {
        id: active.job.id,
        request: active.job.request,
      });
    } catch (error) {
      this.#failActive(
        worker,
        error instanceof Error ? error : new Error(String(error)),
      );
      return;
    }
    this.#clearTimer(active.timer);
    this.#active = null;
    active.job.request.payloadBytes.fill(0);
    active.job.resolve(response);
    this.#pump();
  }

  /** Reject the review running on `worker` (if any) and discard the worker. */
  #failActive(worker: ActiveWorker, error: Error) {
    this.#retire(worker);
    const active = this.#active;
    if (!active || active.worker !== worker) return;
    this.#clearTimer(active.timer);
    this.#active = null;
    active.job.request.payloadBytes.fill(0);
    active.job.reject(error);
    this.#pump();
  }

  #retire(worker: ActiveWorker) {
    if (!worker.live) return;
    worker.live = false;
    if (this.#worker === worker) this.#worker = null;
    try {
      void Promise.resolve(worker.handle.terminate()).catch(() => undefined);
    } catch {
      // Already stopped.
    }
  }

  #discardWorker() {
    this.#cancelIdleStop();
    if (this.#worker) this.#retire(this.#worker);
  }

  #scheduleIdleStop() {
    this.#cancelIdleStop();
    if (!this.#worker?.live) return;
    const worker = this.#worker;
    this.#idleTimer = this.#setTimer(() => {
      this.#idleTimer = null;
      if (!this.#active && this.#worker === worker) this.#retire(worker);
    }, this.#idleMs);
  }

  #cancelIdleStop() {
    if (this.#idleTimer !== null) {
      this.#clearTimer(this.#idleTimer);
      this.#idleTimer = null;
    }
  }
}

/**
 * The main-process IPC answer for one review: the worker's outcome, or a
 * refusal when the worker failed, timed out or answered out of protocol.
 */
export const reviewConnectTransactionForIpc = async (
  runner: Pick<ConnectTransactionReviewRunner, "review">,
  input: unknown,
  onResponse?: (response: ConnectTransactionReviewWorkerResponse) => void,
): Promise<ConnectTransactionReviewOutcome> => {
  try {
    const response = await runner.review(input);
    onResponse?.(response);
    return response.outcome;
  } catch (error) {
    return { ok: false, error: boundConnectTransactionReviewError(error) };
  }
};
