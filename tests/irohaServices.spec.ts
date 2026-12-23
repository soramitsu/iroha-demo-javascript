import { afterEach, describe, expect, it, vi } from "vitest";
import {
  deriveAccountFromRecoveryPhrase,
  deriveAccountAddress,
  normalizeAccountId,
  fetchAccountAssets,
  getSoraCloudHfLeaseStatus,
  pingTorii,
  resolveAccountAlias,
  storeAccountFromRecoveryPhrase,
  prepareAssetTransfer,
  confirmAssetTransfer,
  cancelAssetTransfer,
} from "@/services/iroha";
import { TAIRA_CHAIN_ID } from "@/constants/chains";
import { TAIRA_NETWORK_ID } from "./helpers/inspectedTaira";

const ACCOUNT_ID =
  "testQｺUS3ｷaaｶヰﾛRkﾃgyYﾚMQｱFQ3ｶﾚﾁbPKﾔﾁﾕuﾕ98FJFｾzｽﾍﾙr4jWNKヰHｦfAﾒvgDDU8SJ";
const DESTINATION_ACCOUNT_ID =
  "testQｹヱZﾋdgstT35Aﾚh6ｾﾑwｼgｶﾘv9jﾉLzﾎKﾃLMﾖmzmﾖﾄ7cqｶｱDﾜpH7ﾗGﾑﾊﾇｻDﾗﾎ2B1NF6";

describe("current Iroha service bridge", () => {
  afterEach(() => {
    delete (window as { iroha?: unknown }).iroha;
  });

  it("fails clearly when preload is unavailable", () => {
    expect(() => pingTorii("http://localhost:8080")).toThrow(
      "Iroha bridge is unavailable",
    );
  });

  it("forwards exact reads and NetworkId-bound writes", async () => {
    const fetchAccountAssetsMock = vi.fn().mockResolvedValue({
      items: [],
      nextCursor: null,
    });
    const prepareAssetTransferMock = vi.fn().mockResolvedValue({
      hash: "ab".repeat(32),
      finality: { status: "finalized" },
    });
    (window as any).iroha = {
      fetchAccountAssets: fetchAccountAssetsMock,
      prepareAssetTransfer: prepareAssetTransferMock,
      confirmAssetTransfer: vi.fn().mockResolvedValue({
        kind: "pending",
        transactionHash: "ab".repeat(32),
      }),
      cancelAssetTransfer: vi.fn(),
    };
    const assetsInput = {
      toriiUrl: "http://localhost:8080",
      networkId: TAIRA_NETWORK_ID,
      networkPrefix: 369,
      accountId: ACCOUNT_ID,
      limit: 25,
      cursor: "asset-cursor",
    };
    const transferInput = {
      toriiUrl: "http://localhost:8080",
      chainId: TAIRA_CHAIN_ID,
      networkId: TAIRA_NETWORK_ID,
      networkPrefix: 369,
      accountId: ACCOUNT_ID,
      destinationAccountId: DESTINATION_ACCOUNT_ID,
      assetDefinitionId: "6TEAJqbb8oEPmLncoNiMRbLEK6tw",
      quantity: "1",
    };

    await fetchAccountAssets(assetsInput);
    await prepareAssetTransfer(transferInput);
    const confirmInput = {
      reviewToken: "review",
      expectedContext: {
        toriiUrl: transferInput.toriiUrl,
        chainId: transferInput.chainId,
        networkId: transferInput.networkId,
        networkPrefix: transferInput.networkPrefix,
        accountId: transferInput.accountId,
      },
    };
    await confirmAssetTransfer(confirmInput);
    cancelAssetTransfer({ reviewToken: "review" });
    expect((window as any).iroha.confirmAssetTransfer).toHaveBeenCalledWith(
      confirmInput,
    );
    expect((window as any).iroha.cancelAssetTransfer).toHaveBeenCalledWith({
      reviewToken: "review",
    });

    expect(fetchAccountAssetsMock).toHaveBeenCalledWith(assetsInput);
    expect(prepareAssetTransferMock).toHaveBeenCalledWith(transferInput);
  });

  it("forwards the exact authenticated alias-resolution context", async () => {
    const resolveAliasMock = vi.fn().mockResolvedValue({
      alias: "bob",
      accountId: DESTINATION_ACCOUNT_ID,
      resolved: true,
    });
    (window as any).iroha = { resolveAccountAlias: resolveAliasMock };
    const input = {
      toriiUrl: "http://localhost:8080",
      alias: "bob",
      networkId: TAIRA_NETWORK_ID,
      networkPrefix: 369,
      accountId: ACCOUNT_ID,
    };

    await resolveAccountAlias(input);

    expect(resolveAliasMock).toHaveBeenCalledWith(input);
  });

  it("forwards recovery setup through public-identity-only bridge methods", async () => {
    const identity = {
      accountId: ACCOUNT_ID,
      publicKeyHex: "ab".repeat(32),
      signingAlgorithm: "ed25519",
    };
    const derive = vi.fn().mockReturnValue(identity);
    const store = vi.fn().mockResolvedValue(identity);
    (window as any).iroha = {
      deriveAccountFromRecoveryPhrase: derive,
      storeAccountFromRecoveryPhrase: store,
    };
    const input = {
      recoveryPhrase:
        "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about",
      signingAlgorithm: "ed25519",
      networkPrefix: 369,
    };

    expect(deriveAccountFromRecoveryPhrase(input)).toEqual(identity);
    await expect(storeAccountFromRecoveryPhrase(input)).resolves.toEqual(
      identity,
    );

    expect(derive).toHaveBeenCalledWith(input);
    expect(store).toHaveBeenCalledWith(input);
    expect(JSON.stringify(identity)).not.toContain("privateKey");
  });

  it("delegates canonical address work to the synchronous preload boundary", () => {
    const identity = {
      accountId: ACCOUNT_ID,
      publicKeyHex: "ab".repeat(32),
      signingAlgorithm: "ed25519",
    };
    const derive = vi.fn().mockReturnValue(identity);
    const normalize = vi.fn().mockReturnValue(ACCOUNT_ID);
    (window as any).iroha = {
      deriveAccountAddress: derive,
      normalizeAccountId: normalize,
    };
    const deriveInput = {
      publicKeyHex: identity.publicKeyHex,
      signingAlgorithm: identity.signingAlgorithm,
      networkPrefix: 369,
    };
    const normalizeInput = { accountId: ACCOUNT_ID, networkPrefix: 369 };

    expect(deriveAccountAddress(deriveInput)).toEqual(identity);
    expect(normalizeAccountId(normalizeInput)).toBe(ACCOUNT_ID);
    expect(derive).toHaveBeenCalledWith(deriveInput);
    expect(normalize).toHaveBeenCalledWith(normalizeInput);
  });

  it("forwards the exact SoraCloud lease status selector", async () => {
    const getStatus = vi.fn().mockResolvedValue({ source: {}, pool: null });
    (window as any).iroha = { getSoraCloudHfLeaseStatus: getStatus };
    const input = {
      toriiUrl: "http://localhost:8080",
      networkId: TAIRA_NETWORK_ID,
      networkPrefix: 369,
      accountId: ACCOUNT_ID,
      repoId: "openai/gpt-oss",
      revision: "0123456789abcdef0123456789abcdef01234567",
      storageClass: "warm" as const,
      leaseTermMs: 604_800_000,
    };

    await getSoraCloudHfLeaseStatus(input);

    expect(getStatus).toHaveBeenCalledWith(input);
  });
});
