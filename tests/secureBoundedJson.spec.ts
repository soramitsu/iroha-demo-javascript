import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const nativeState = vi.hoisted(() => ({
  files: new Map<string, Buffer>(),
}));

vi.mock("../electron/irohaJsNativeDir", () => {
  const fileKey = (rootPath: string, filename: string) =>
    `${rootPath}\u0000${filename}`;
  const binding = {
    securePrivateFileAbiVersion: () => 1,
    securePrivateDirectoryEnsure: () => undefined,
    securePrivateFileRead: (
      rootPath: string,
      filename: string,
      maximumBytes: number,
    ) => {
      const bytes = nativeState.files.get(fileKey(rootPath, filename));
      if (!bytes) return null;
      if (bytes.length > maximumBytes) throw new Error("file exceeds bound");
      return Buffer.from(bytes);
    },
    securePrivateFileWriteAtomic: (
      rootPath: string,
      filename: string,
      bytes: Uint8Array,
      maximumBytes: number,
    ) => {
      if (bytes.length > maximumBytes) throw new Error("file exceeds bound");
      const stored = Buffer.from(bytes);
      nativeState.files.set(fileKey(rootPath, filename), stored);
      return Buffer.from(stored);
    },
  };
  return {
    REQUIRED_SECURE_PRIVATE_FILE_ABI_VERSION: 1,
    getInstalledIrohaJsNativeBinding: () => binding,
    installGlobalIrohaJsNativeBinding: () => binding,
  };
});

import {
  governanceIntegrityDirectoryPath,
  loadSecureBoundedJson,
  secureReadBoundedFile,
  secureWriteBoundedFile,
} from "../electron/secureBoundedJson";

const options = {
  label: "Test integrity state",
  maximumBytes: 4096,
} as const;

const targetPath = (): string =>
  join(
    governanceIntegrityDirectoryPath(resolve(tmpdir(), "iroha-test-user-data")),
    "state.json",
  );

describe("native secure bounded JSON boundary", () => {
  beforeEach(() => nativeState.files.clear());

  it("atomically replaces bytes and reads back strict JSON", () => {
    const path = targetPath();
    const first = Buffer.from('{"schema":"test.v1","value":1}', "utf8");
    const second = Buffer.from('{"schema":"test.v1","value":2}', "utf8");

    expect(secureWriteBoundedFile(path, first, options).bytes).toEqual(first);
    const written = secureWriteBoundedFile(path, second, options);
    expect(written.bytes).toEqual(second);
    expect(written.sha256).toBe(
      createHash("sha256").update(second).digest("hex"),
    );
    expect(secureReadBoundedFile(path, options).bytes).toEqual(second);
    expect(loadSecureBoundedJson(path, options).value).toEqual({
      schema: "test.v1",
      value: 2,
    });
  });

  it("rejects empty, oversized, and relative inputs before native I/O", () => {
    const path = targetPath();

    expect(() =>
      secureWriteBoundedFile(path, Buffer.alloc(0), options),
    ).toThrow(/non-empty bounded/u);
    expect(() =>
      secureWriteBoundedFile(path, Buffer.alloc(4097), options),
    ).toThrow(/non-empty bounded/u);
    expect(() =>
      secureWriteBoundedFile(
        "relative-state.json",
        Buffer.from("{}", "utf8"),
        options,
      ),
    ).toThrow(/path or byte bound/u);
  });

  it("rejects ambiguous JSON instead of accepting compatibility input", () => {
    const path = targetPath();
    secureWriteBoundedFile(
      path,
      Buffer.from('{"schema":"test.v1","schema":"test.v1"}', "utf8"),
      options,
    );

    expect(() => loadSecureBoundedJson(path, options)).toThrow(
      /duplicate key/u,
    );
  });

  it("fails closed when the native file is absent", () => {
    expect(() => secureReadBoundedFile(targetPath(), options)).toThrow(
      /does not exist/u,
    );
  });
});
