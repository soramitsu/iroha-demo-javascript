export const SORA_CARS_SETTLEMENT_FIXTURE_SCHEMA: "iroha.wallet.game-settlement-fixture.v1";
export const SORA_CARS_SETTLEMENT_SOURCE_SCHEMA: "iroha.wallet.game-settlement-capture.v1";
export const SORA_CARS_SETTLEMENT_FIXTURE_DIRECTORY: string;
export const SORA_CARS_SETTLEMENT_SOURCE_DIGESTS: Readonly<
  Record<string, string>
>;
export const SORA_CARS_SETTLEMENT_BROTLI: Readonly<{
  format: "brotli";
  mode: "generic";
  quality: number;
  lgwin: number;
}>;
export const SORA_CARS_SETTLEMENT_PUBLIC_TEST_VECTORS: Readonly<{
  walletTransportX25519PrivateKeyHex: string;
  authorityEd25519SeedHex: string;
  wrongAuthorityEd25519SeedHex: string;
}>;

export interface SoraCarsEvidenceRevisions {
  nativeRuntime: string;
  originalPairedGame: string;
  gameTransport: string;
  nativeAndSdkSuccessor: string;
  gameWithRustWalletRegression: string;
  browserSdkWithToriiInteroperability: string;
  walletChecker: string;
}

export interface SoraCarsSettlementFixtureDifference {
  file: string;
  reason: "missing" | "differs";
  committedSha256?: string;
  regeneratedSha256?: string;
}

/** Brotli-compress the unsigned payload with the fixture's fixed parameters. */
export function compressSettlementPayload(payload: Uint8Array): Buffer;

/** Signed revisions stated by the evidence document. */
export function parseEvidenceRevisions(
  markdown: string,
): SoraCarsEvidenceRevisions;

/** Verify the evidence and return the fixture files; nothing is written. */
export function buildSoraCarsSettlementFixture(input: {
  evidenceDirectory: string;
  evidenceDocument?: string;
}): Map<string, Buffer>;

export function compareSoraCarsSettlementFixture(
  files: Map<string, Buffer>,
  directory: string,
): SoraCarsSettlementFixtureDifference[];

export function writeSoraCarsSettlementFixture(
  files: Map<string, Buffer>,
  directory: string,
): { file: string; bytes: number; sha256: string }[];
