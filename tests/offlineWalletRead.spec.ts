import { describe, expect, it, vi } from "vitest";
import type { ToriiClient } from "@iroha/iroha-js";
import { readOfflineWalletOriginal } from "../electron/offlineWalletRead";
import type { OfflineWalletSelection } from "@/types/offline";

describe("offline preload dispatch", () => {
  const cases = [
    ["load-issuance", "LoadIssuance"],
    ["load-finality", "LoadFinality"],
    ["load-epoch", "LoadEpoch"],
    ["ledger-finality", "LedgerFinality"],
    ["ledger-epoch", "LedgerEpoch"],
  ] as const;
  it.each(cases)(
    "dispatches %s through the current SDK with vault auth",
    async (kind, suffix) => {
      const original = Uint8Array.of(1, 2, 3);
      const sdkRead = vi.fn().mockResolvedValue({
        accountId: "caller",
        networkId: { literal: "exact-network" },
        canonicalResponseOriginal: original,
      });
      const client = {
        [`getKagemushaWallet${suffix}OriginalV1`]: sdkRead,
      } as unknown as ToriiClient;
      const canonicalAuth = {
        accountId: "caller",
        privateKey: Buffer.alloc(32, 1),
      };
      const input = {
        kind,
        selection: {
          schemeId: "11".repeat(32),
          walletId: "22".repeat(32),
          requestId: "33".repeat(32),
        },
      } as OfflineWalletSelection;
      const result = await readOfflineWalletOriginal(
        client,
        canonicalAuth,
        input,
      );
      expect(sdkRead).toHaveBeenCalledWith(input.selection, { canonicalAuth });
      expect(result).toEqual({
        kind,
        accountId: "caller",
        networkId: "exact-network",
        canonicalResponseOriginal: original,
      });
      expect(result.canonicalResponseOriginal).not.toBe(original);
      expect(JSON.stringify(result)).not.toContain("privateKey");
    },
  );
  it("rejects an unknown kind without issuing a request", async () => {
    await expect(
      readOfflineWalletOriginal(
        {} as ToriiClient,
        { accountId: "caller", privateKey: Buffer.alloc(32) },
        { kind: "top-up", selection: {} } as unknown as OfflineWalletSelection,
      ),
    ).rejects.toThrow("Unsupported");
  });
});
