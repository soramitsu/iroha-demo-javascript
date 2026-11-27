import { afterEach, describe, expect, it, vi } from "vitest";

const sdk = vi.hoisted(() => ({
  parseEncoded: vi.fn(),
  normalizeAssetDefinitionId: vi.fn(),
}));

vi.mock("@iroha/iroha-js/address", () => ({
  AccountAddress: { parseEncoded: sdk.parseEncoded },
}));
vi.mock("@iroha/iroha-js/normalizers", () => ({
  normalizeAssetDefinitionId: sdk.normalizeAssetDefinitionId,
}));

const nativeBindingError = () =>
  Object.assign(
    new Error("Native binding required; source verification failed."),
    {
      code: "ERR_IROHA_NATIVE_BINDING",
      nativeStatus: "source_provenance_error",
    },
  );

afterEach(() => {
  sdk.parseEncoded.mockReset();
  sdk.normalizeAssetDefinitionId.mockReset();
});

describe("native binding failures at account and asset validators", () => {
  it("propagates the original native error from account ID validation", async () => {
    const { normalizeCanonicalAccountIdLiteral } = await import(
      "../electron/accountAddress"
    );
    const failure = nativeBindingError();
    sdk.parseEncoded.mockImplementation(() => {
      throw failure;
    });
    expect(() =>
      normalizeCanonicalAccountIdLiteral("sorauexample", "accountId", 369),
    ).toThrow(failure);
  });

  it("still reports an ordinary account parse failure as a field error", async () => {
    const { normalizeCanonicalAccountIdLiteral } = await import(
      "../electron/accountAddress"
    );
    sdk.parseEncoded.mockImplementation(() => {
      throw new Error("bad checksum");
    });
    expect(() =>
      normalizeCanonicalAccountIdLiteral("sorauexample", "accountId", 369),
    ).toThrow(
      "accountId must be a canonical I105 account ID for network prefix 369.",
    );
  });

  it("propagates the original native error from asset definition validation", async () => {
    const { normalizeFirstReleaseAssetDefinitionId } = await import(
      "../electron/assetDefinitionId"
    );
    const failure = nativeBindingError();
    sdk.normalizeAssetDefinitionId.mockImplementation(() => {
      throw failure;
    });
    expect(() =>
      normalizeFirstReleaseAssetDefinitionId("7FF2EKZbaWzi5QTD6hewE2voveah"),
    ).toThrow(failure);
  });

  it("still reports an ordinary asset definition failure as a field error", async () => {
    const { normalizeFirstReleaseAssetDefinitionId } = await import(
      "../electron/assetDefinitionId"
    );
    sdk.normalizeAssetDefinitionId.mockImplementation(() => {
      throw new Error("bad base58");
    });
    expect(() =>
      normalizeFirstReleaseAssetDefinitionId("7FF2EKZbaWzi5QTD6hewE2voveah"),
    ).toThrow(
      "assetDefinitionId must be an exact canonical Base58 asset definition ID.",
    );
  });
});
