#!/usr/bin/env node

import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
} from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const PLATFORM_SUFFIXES = Object.freeze({
  mac: [".dmg", ".zip"],
  win: [".exe", ".zip"],
  linux: [".AppImage", ".deb", ".rpm"],
});
const ALL_SUFFIXES = new Set(Object.values(PLATFORM_SUFFIXES).flat());
const PLATFORM_ARCHITECTURES = Object.freeze({
  mac: new Set(["x64", "arm64"]),
  win: new Set(["x64"]),
  linux: new Set(["x64"]),
});
const SEMVER_PATTERN = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/u;
const SCRIPT_DIRECTORY = dirname(fileURLToPath(import.meta.url));

const requireRealDirectory = (path, label) => {
  const stats = lstatSync(path);
  if (!stats.isDirectory() || stats.isSymbolicLink()) {
    throw new Error(`${label} must be a real, non-symlink directory.`);
  }
};

export const collectReleaseArtifacts = ({
  platform,
  arch,
  version,
  sourceDirectory,
  targetDirectory,
}) => {
  const expectedSuffixes = PLATFORM_SUFFIXES[platform];
  if (!expectedSuffixes) {
    throw new Error(`Unsupported release platform: ${String(platform)}`);
  }
  if (!PLATFORM_ARCHITECTURES[platform].has(arch)) {
    throw new Error(
      `Unsupported release architecture for ${platform}: ${String(arch)}`,
    );
  }
  if (typeof version !== "string" || !SEMVER_PATTERN.test(version)) {
    throw new Error(`Invalid release version: ${String(version)}`);
  }
  const source = resolve(sourceDirectory);
  const target = resolve(targetDirectory);
  if (source === target) {
    throw new Error(
      "Release source and artifact output directories must differ.",
    );
  }
  requireRealDirectory(source, "Release source directory");
  if (existsSync(target)) {
    requireRealDirectory(target, "Artifact output directory");
    if (readdirSync(target).length !== 0) {
      throw new Error("Artifact output directory must start empty.");
    }
  } else {
    mkdirSync(target, { recursive: true });
  }

  const files = readdirSync(source, { withFileTypes: true })
    .filter((entry) => entry.isFile() && !entry.isSymbolicLink())
    .map((entry) => entry.name);
  const recognized = files.filter((name) =>
    [...ALL_SUFFIXES].some((suffix) => name.endsWith(suffix)),
  );
  const selected = expectedSuffixes.map(
    (suffix) => `SORA-Wallet-${version}-${platform}-${arch}${suffix}`,
  );
  const missing = selected.filter((name) => !recognized.includes(name));
  if (missing.length > 0) {
    throw new Error(
      `Release platform ${platform}/${arch} is missing exact artifacts: ${missing.join(", ")}.`,
    );
  }
  const unexpected = recognized.filter((name) => !selected.includes(name));
  if (unexpected.length > 0) {
    throw new Error(
      `Release platform ${platform} produced unexpected distributables: ${unexpected.join(", ")}.`,
    );
  }
  for (const name of selected) {
    copyFileSync(resolve(source, name), resolve(target, name));
  }
  return selected;
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const platformIndex = process.argv.indexOf("--platform");
  const platform = platformIndex >= 0 ? process.argv[platformIndex + 1] : "";
  const archIndex = process.argv.indexOf("--arch");
  const arch = archIndex >= 0 ? process.argv[archIndex + 1] : "";
  const packageJson = JSON.parse(
    readFileSync(resolve(SCRIPT_DIRECTORY, "../package.json"), "utf8"),
  );
  const selected = collectReleaseArtifacts({
    platform,
    arch,
    version: packageJson.version,
    sourceDirectory: resolve(process.cwd(), "release"),
    targetDirectory: resolve(process.cwd(), "artifact-output"),
  });
  console.info(
    `Collected ${selected.length} exact ${platform}/${arch} artifacts for ${packageJson.version}.`,
  );
}
