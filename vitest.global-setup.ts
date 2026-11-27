import { mkdtempSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

// The SDK copies its verified 200+ MiB native binding into os.tmpdir() in every
// process that loads it and removes the copy only on a normal process exit,
// which Vitest's recycled test workers never reach. Each run therefore gets its
// own temporary root, removed with everything left in it when the run ends.
export default function setup(): () => void {
  const previous = process.env.TMPDIR;
  const runRoot = realpathSync.native(
    mkdtempSync(join(tmpdir(), "wallet-vitest-")),
  );
  process.env.TMPDIR = runRoot;
  return () => {
    if (previous === undefined) delete process.env.TMPDIR;
    else process.env.TMPDIR = previous;
    rmSync(runRoot, { recursive: true, force: true });
  };
}
