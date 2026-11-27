import { describe, expect, it } from "vitest";
import {
  SORACLOUD_LEASE_JOIN_CONFIRMATION_CHANNEL,
  isSoraCloudLeaseJoinConfirmation,
  type SoraCloudLeaseJoinConfirmation,
} from "../electron/soraCloudLeaseJoinBoundary";

const confirmation = (): SoraCloudLeaseJoinConfirmation => ({
  accountId: "testuﾛ1PaQｽGh1ｴ6pAﾜnqｸfJuｿMﾑVqﾏvQﾐﾚｼｾﾋaﾈｳﾊc1ｺﾊ1GGM2D",
  toriiUrl: "https://taira.sora.org",
  networkId:
    "hash:4978D0BD15FC32B834672B27BBD8A03653B1DF060A1EEE7E9374D29AF3886D91#6774",
  repoId: "openai/gpt-oss",
  revision: "0123456789abcdef0123456789abcdef01234567",
  serviceName: "gpt-oss-inference",
  apartmentName: null,
  storageClass: "warm",
  leaseTermMs: 604_800_000,
  leaseAssetDefinitionId: "6TEAJqbb8oEPmLncoNiMRbLEK6tw",
  baseFee: "12.5",
});

describe("SoraCloud HF lease-join confirmation boundary", () => {
  it("accepts only the exact current confirmation shape", () => {
    expect(SORACLOUD_LEASE_JOIN_CONFIRMATION_CHANNEL).toBe(
      "soracloud:confirm-hf-lease-join",
    );
    expect(isSoraCloudLeaseJoinConfirmation(confirmation())).toBe(true);
    expect(
      isSoraCloudLeaseJoinConfirmation({
        ...confirmation(),
        apartmentName: "shared-apartment",
        storageClass: "hot",
      }),
    ).toBe(true);
  });

  it("rejects missing, extra, and retired compatibility fields", () => {
    const { networkId: _networkId, ...missingNetworkId } = confirmation();
    void _networkId;
    expect(isSoraCloudLeaseJoinConfirmation(missingNetworkId)).toBe(false);
    expect(
      isSoraCloudLeaseJoinConfirmation({
        ...confirmation(),
        chainId: "fc56984b-2be7-431d-840e-21514d1883f0",
      }),
    ).toBe(false);
    expect(
      isSoraCloudLeaseJoinConfirmation({
        ...confirmation(),
        assetDefinitionId: confirmation().leaseAssetDefinitionId,
      }),
    ).toBe(false);
  });

  it.each([
    ["accountId", " account"],
    ["toriiUrl", ""],
    ["networkId", "network\n"],
    ["repoId", " repo"],
    ["revision", "revision "],
    ["serviceName", ""],
    ["apartmentName", " "],
    ["storageClass", "standard"],
    ["leaseTermMs", 0],
    ["leaseTermMs", 1.5],
    ["leaseAssetDefinitionId", " asset"],
  ] as const)("rejects a non-canonical %s", (field, value) => {
    expect(
      isSoraCloudLeaseJoinConfirmation({
        ...confirmation(),
        [field]: value,
      }),
    ).toBe(false);
  });

  it.each(["00", "01", "1.", "1.0", "1e3", "-1", " 1", "1 "])(
    "rejects non-canonical base fee %j",
    (baseFee) => {
      expect(
        isSoraCloudLeaseJoinConfirmation({ ...confirmation(), baseFee }),
      ).toBe(false);
    },
  );

  it.each(["0", "1", "1.000000000000000000000000001"])(
    "accepts canonical current lease quantity %j",
    (baseFee) => {
      expect(
        isSoraCloudLeaseJoinConfirmation({ ...confirmation(), baseFee }),
      ).toBe(true);
    },
  );
});
