import { createHash } from "node:crypto";
import {
  existsSync,
  lstatSync,
  readFileSync,
  readdirSync,
  realpathSync,
} from "node:fs";
import { execFileSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const defaultProjectRoot = resolve(scriptDir, "..");

const REQUIRED_ROOT_EXPORTS = [
  "AccountAddress",
  "LocalSigningContext",
  "NetworkId",
  "ToriiClient",
  "assembleSoracloudHfSharedLeaseJoinRequest",
  "buildCreateKaigiInstruction",
  "buildEndKaigiInstruction",
  "buildJoinKaigiInstruction",
  "buildRegisterAccountInstruction",
  "buildSoracloudHfSharedLeaseJoinDraft",
  "buildTransferAssetInstruction",
  "buildTransactionPayload",
  "discoverNetworkIdentity",
  "encodeAssetDefinitionIdNoritoValue",
  "encodeQuantityNoritoValue",
  "hashSignedTransaction",
  "normalizeAssetDefinitionId",
  "normalizeAssetHoldingId",
  "quoteAndSignTransaction",
  "reviewTransactionPayload",
  "signQuotedTransactionPayload",
  "noritoDecodeInstruction",
];
const GIT_REVISION_PATTERN = /^[0-9a-f]{40}$/u;

export const hasCurrentIrohaSdkApi = (sdkRoot) =>
  existsSync(join(sdkRoot, "dist", "index.js")) &&
  existsSync(join(sdkRoot, "index.d.ts")) &&
  existsSync(join(sdkRoot, "dist", "browser.js")) &&
  existsSync(join(sdkRoot, "browser.d.ts")) &&
  existsSync(join(sdkRoot, "dist", "canonicalRequest.js")) &&
  existsSync(join(sdkRoot, "canonical-request.d.ts")) &&
  existsSync(join(sdkRoot, "dist", "transactionCodec.js")) &&
  existsSync(join(sdkRoot, "transaction-codec.d.ts"));

const distributionTree = (root, directory = root, entries = new Map()) => {
  for (const name of readdirSync(directory).sort((left, right) =>
    left.localeCompare(right),
  )) {
    const path = join(directory, name);
    const metadata = lstatSync(path);
    if (metadata.isSymbolicLink()) {
      throw new Error(
        `The current linked SDK tree contains a symbolic link: ${path}.`,
      );
    }
    if (metadata.isDirectory()) {
      distributionTree(root, path, entries);
      continue;
    }
    if (!metadata.isFile()) {
      throw new Error(
        `The current linked SDK tree contains a non-file entry: ${path}.`,
      );
    }
    const relativePath = path.slice(root.length + 1);
    entries.set(
      relativePath,
      createHash("sha256").update(readFileSync(path)).digest("hex"),
    );
  }
  return entries;
};

export const assertCurrentIrohaSdkDistribution = (sdkRoot) => {
  const sourceRoot = join(sdkRoot, "src");
  const distributionRoot = join(sdkRoot, "dist");
  for (const [path, label] of [
    [sourceRoot, "source"],
    [distributionRoot, "distribution"],
  ]) {
    if (!existsSync(path)) {
      throw new Error(
        `The current linked SDK ${label} tree is missing at ${path}.`,
      );
    }
    const metadata = lstatSync(path);
    if (!metadata.isDirectory() || metadata.isSymbolicLink()) {
      throw new Error(
        `The current linked SDK ${label} tree must be a real directory at ${path}.`,
      );
    }
  }
  const source = distributionTree(sourceRoot);
  const distribution = distributionTree(distributionRoot);
  if (
    source.size !== distribution.size ||
    [...source].some(([path, digest]) => distribution.get(path) !== digest)
  ) {
    throw new Error(
      "The current linked @iroha/iroha-js dist tree does not exactly match its src tree. " +
        "Run npm run build:dist in the sibling SDK checkout before using the wallet.",
    );
  }
};

const assertCurrentIrohaSdkExports = (sdkRoot) => {
  const entry = join(sdkRoot, "dist", "index.js");
  const inspectionSource = [
    'import { pathToFileURL } from "node:url";',
    "const [entry, expectedJson] = process.argv.slice(1);",
    "const expected = JSON.parse(expectedJson);",
    "const sdk = await import(pathToFileURL(entry).href);",
    "const missing = expected.filter((name) => typeof sdk[name] !== 'function');",
    "if (missing.length) {",
    "  console.error(missing.join(','));",
    "  process.exit(1);",
    "}",
  ].join("\n");
  try {
    execFileSync(
      process.execPath,
      [
        "--input-type=module",
        "--eval",
        inspectionSource,
        entry,
        JSON.stringify(REQUIRED_ROOT_EXPORTS),
      ],
      { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] },
    );
  } catch (error) {
    const detail =
      error && typeof error === "object" && "stderr" in error
        ? String(error.stderr ?? "").trim()
        : "";
    throw new Error(
      `The current linked @iroha/iroha-js runtime exports are incomplete${detail ? `: ${detail}` : "."}`,
    );
  }
};

export const buildIrohaSdkAliases = (sdkRoot) => {
  const dist = resolve(sdkRoot, "dist");
  return [
    {
      find: "@iroha/iroha-js/address",
      replacement: resolve(dist, "public/address.js"),
    },
    {
      find: "@iroha/iroha-js/browser",
      replacement: resolve(dist, "browser.js"),
    },
    {
      find: "@iroha/iroha-js/crypto",
      replacement: resolve(dist, "public/crypto.js"),
    },
    {
      find: "@iroha/iroha-js/connect-browser",
      replacement: resolve(dist, "connect.browser.js"),
    },
    {
      find: "@iroha/iroha-js/canonical-request",
      replacement: resolve(dist, "canonicalRequest.js"),
    },
    {
      find: "@iroha/iroha-js/transaction-codec",
      replacement: resolve(dist, "public/transactionCodec.js"),
    },
    {
      find: "@iroha/iroha-js",
      replacement: resolve(dist, "index.js"),
    },
  ];
};

export const resolveIrohaSourceGitRevision = ({
  sdkRoot,
  env = process.env,
  readGitRevision = (irohaRoot) =>
    execFileSync("git", ["-C", irohaRoot, "rev-parse", "HEAD"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }),
} = {}) => {
  if (typeof sdkRoot !== "string" || sdkRoot.length === 0) {
    throw new TypeError("The current Iroha SDK root is required.");
  }
  const configuredRevision = String(
    env.IROHA_JS_NATIVE_SOURCE_GIT_REVISION ?? "",
  ).trim();
  const currentRevision = String(
    readGitRevision(resolve(sdkRoot, "../..")),
  ).trim();
  if (!GIT_REVISION_PATTERN.test(currentRevision)) {
    throw new Error(
      "The current Iroha source revision must be one exact lowercase 40-character Git SHA.",
    );
  }
  if (
    configuredRevision &&
    (!GIT_REVISION_PATTERN.test(configuredRevision) ||
      configuredRevision !== currentRevision)
  ) {
    throw new Error(
      "IROHA_JS_NATIVE_SOURCE_GIT_REVISION must exactly match the selected Iroha checkout HEAD.",
    );
  }
  return currentRevision;
};

export const resolveCurrentIrohaSdkSourceRoot = ({
  projectRoot = defaultProjectRoot,
} = {}) => {
  const sdkRoot = resolve(projectRoot, "../iroha/javascript/iroha_js");
  if (!existsSync(sdkRoot)) {
    throw new Error(
      `The current linked @iroha/iroha-js API is unavailable at ${sdkRoot}.`,
    );
  }
  const sdkRootStat = lstatSync(sdkRoot);
  if (!sdkRootStat.isDirectory() || sdkRootStat.isSymbolicLink()) {
    throw new Error(
      `The current linked @iroha/iroha-js root must be the real sibling directory at ${sdkRoot}.`,
    );
  }
  if (realpathSync(sdkRoot) !== sdkRoot) {
    throw new Error(
      `The current linked @iroha/iroha-js root is not canonical: ${sdkRoot}.`,
    );
  }
  return sdkRoot;
};

export const resolveCurrentIrohaSdkRoot = ({
  projectRoot = defaultProjectRoot,
  log = console.info,
} = {}) => {
  const sdkRoot = resolveCurrentIrohaSdkSourceRoot({ projectRoot });
  if (!hasCurrentIrohaSdkApi(sdkRoot)) {
    throw new Error(
      `The current linked @iroha/iroha-js API is unavailable at ${sdkRoot}. ` +
        "Build the sibling SDK before running the wallet; pinned or cached historical SDK fallbacks are not permitted.",
    );
  }
  assertCurrentIrohaSdkDistribution(sdkRoot);
  assertCurrentIrohaSdkExports(sdkRoot);
  log(`[iroha-sdk] using current linked SDK at ${sdkRoot}`);
  return sdkRoot;
};

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  try {
    console.log(resolveCurrentIrohaSdkRoot());
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
