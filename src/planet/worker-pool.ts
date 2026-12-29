/** how many failed workers are replaced in a match */
const WORKER_RESTARTS = 8;

export interface WorkerJob<Result> {
  message: unknown;
  /** handed over to the worker with the message */
  transfer: Transferable[];
  done(result: Result): void;
  /** its worker failed: the job has to be taken again */
  abandon(): void;
}

/**
 * Workers that each take one job after another. A worker tells that it is ready with `null`. Returns what hands out
 * jobs to all idle ones.
 */
export function createWorkerPool<Result>(spawn: () => Worker, size: number, take: () => WorkerJob<Result> | null): () => void {
  let restartsLeft = WORKER_RESTARTS;
  const feed = (): void => workers.forEach((next) => next());
  const workers = Array.from({ length: size }, () => {
    let worker: Worker;
    let current: WorkerJob<Result> | null = null;
    let isReady = false;
    const next = (): void => {
      if (!isReady || current) return;
      current = take();
      if (current) worker.postMessage(current.message, current.transfer);
    };
    const receive = ({ data }: MessageEvent<Result | null>): void => {
      if (!data) isReady = true;
      else {
        const job = current!;
        current = null;
        job.done(data);
      }
      next();
    };
    /** a failed worker is replaced, and its job is done again */
    const fail = (event: ErrorEvent): void => {
      console.error('planet worker failed', event.message);
      worker.terminate();
      isReady = false;
      current?.abandon();
      current = null;
      // a worker that keeps failing must not be started for ever
      if (restartsLeft > 0) {
        restartsLeft--;
        start();
      }
      feed();
    };
    const start = (): void => {
      worker = spawn();
      worker.onmessage = receive;
      worker.onerror = fail;
    };
    start();
    return next;
  });
  return feed;
}
