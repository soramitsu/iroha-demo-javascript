import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, describe, expect, it } from "vitest";
import { collectReleaseArtifacts } from "../scripts/collect-release-artifacts.mjs";

const roots = [];
const VERSION = "2.0.1";
const fixture = (...names) => {
  const root = mkdtempSync(join(tmpdir(), "sora-release-artifacts-"));
  const sourceDirectory = join(root, "release");
  const targetDirectory = join(root, "artifact-output");
  mkdirSync(sourceDirectory);
  for (const name of names) writeFileSync(join(sourceDirectory, name), name);
  roots.push(root);
  return { sourceDirectory, targetDirectory };
};

afterEach(() => {
  for (const root of roots.splice(0)) {
    rmSync(root, { recursive: true, force: true });
  }
});

describe("exact release artifact inventory", () => {
  it.each([
    [
      "mac",
      "arm64",
      ["SORA-Wallet-2.0.1-mac-arm64.dmg", "SORA-Wallet-2.0.1-mac-arm64.zip"],
    ],
    [
      "win",
      "x64",
      ["SORA-Wallet-2.0.1-win-x64.exe", "SORA-Wallet-2.0.1-win-x64.zip"],
    ],
    [
      "linux",
      "x64",
      [
        "SORA-Wallet-2.0.1-linux-x64.AppImage",
        "SORA-Wallet-2.0.1-linux-x64.deb",
        "SORA-Wallet-2.0.1-linux-x64.rpm",
      ],
    ],
  ])("collects the exact %s/%s matrix", (platform, arch, names) => {
    const directories = fixture(...names);

    expect(
      collectReleaseArtifacts({
        platform,
        arch,
        version: VERSION,
        ...directories,
      }).sort(),
    ).toEqual([...names].sort());
  });

  it("rejects missing, stale-version, wrong-architecture, and cross-platform distributables", () => {
    expect(() =>
      collectReleaseArtifacts({
        platform: "mac",
        arch: "arm64",
        version: VERSION,
        ...fixture("SORA-Wallet-2.0.1-mac-arm64.dmg"),
      }),
    ).toThrow("missing exact artifacts");
    expect(() =>
      collectReleaseArtifacts({
        platform: "mac",
        arch: "arm64",
        version: VERSION,
        ...fixture(
          "SORA-Wallet-2.0.0-mac-arm64.dmg",
          "SORA-Wallet-2.0.0-mac-arm64.zip",
        ),
      }),
    ).toThrow("missing exact artifacts");
    expect(() =>
      collectReleaseArtifacts({
        platform: "mac",
        arch: "arm64",
        version: VERSION,
        ...fixture(
          "SORA-Wallet-2.0.1-mac-arm64.dmg",
          "SORA-Wallet-2.0.1-mac-arm64.zip",
          "SORA-Wallet-2.0.1-mac-x64.zip",
        ),
      }),
    ).toThrow("unexpected distributables");
    expect(() =>
      collectReleaseArtifacts({
        platform: "mac",
        arch: "arm64",
        version: VERSION,
        ...fixture(
          "SORA-Wallet-2.0.1-mac-arm64.dmg",
          "SORA-Wallet-2.0.1-mac-arm64.zip",
          "SORA-Wallet-2.0.1-win-x64.exe",
        ),
      }),
    ).toThrow("unexpected distributables");
  });
});
