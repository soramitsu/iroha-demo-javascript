// @vitest-environment node

import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { buildSoracloudHfSharedLeaseJoinDraft } from "@iroha/iroha-js";
import { decodeDraftInstruction } from "../electron/draftInstruction";
import { installGlobalIrohaJsNativeBinding } from "../electron/irohaJsNativeDir";
import {
  SORACLOUD_LEASE_JOIN_CONFIRMATION_CHANNEL,
  isSoraCloudLeaseJoinConfirmation,
  requireExactSoraCloudJoinInstruction,
  type SoraCloudLeaseJoinConfirmation,
} from "../electron/soraCloudLeaseJoinBoundary";
import drafts from "./fixtures/torii-drafts/drafts.json";

const confirmation = (): SoraCloudLeaseJoinConfirmation => ({
  accountId:
    "testQﾌbﾏUｴﾙNﾆcNｶ3a4ヱ7ｺuｳMpRﾃBﾑﾈｼｻGxｵﾄEG9pXi7ﾂﾓｱｸUUﾙJﾛKyFﾛヰjWKNﾋ8N74X8",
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

describe("SoraCloud HF lease join draft", () => {
  // Use the staged addon the built preload loads; source files resolve another.
  beforeAll(() => {
    installGlobalIrohaJsNativeBinding(
      pathToFileURL(resolve("dist/preload/preload.cjs")).href,
    );
  });

  const { signer, signature, tx_instructions } = drafts.soracloud_join;
  const reviewed = (change: Record<string, unknown> = {}) => ({
    payload: buildSoracloudHfSharedLeaseJoinDraft({
      repoId: "openai/gpt-oss",
      revision: "0123456789abcdef0123456789abcdef01234567",
      serviceName: "gpt_oss_inference",
      apartmentName: null,
      storageClass: "warm",
      leaseTermMs: 604_800_000,
      leaseAssetDefinitionId: "61CtjvNd9T3THAR65GsMVHr82Bjc",
      baseFee: "12.5",
      ...change,
    }).payload,
    signer,
    signature,
  });
  const decoded = () => decodeDraftInstruction(tx_instructions[0]!, 369);

  it("accepts the instruction Torii frames for the signed join", () => {
    expect(
      Object.keys(requireExactSoraCloudJoinInstruction(decoded(), reviewed())),
    ).toEqual(["JoinSoracloudHfSharedLease"]);
  });

  it.each([
    ["base_fee", { baseFee: "12.6" }],
    ["service_name", { serviceName: "other" }],
    ["apartment_name", { apartmentName: "other" }],
    ["lease_term_ms", { leaseTermMs: 604_800_001 }],
    ["storage class", { storageClass: "hot" }],
  ])("refuses a draft whose %s was not reviewed", (field, change) => {
    expect(() =>
      requireExactSoraCloudJoinInstruction(decoded(), reviewed(change)),
    ).toThrow(field);
  });

  it("refuses a substituted signature or a different instruction", () => {
    expect(() =>
      requireExactSoraCloudJoinInstruction(decoded(), {
        ...reviewed(),
        signature: "00".repeat(64),
      }),
    ).toThrow("provenance");
    expect(() =>
      requireExactSoraCloudJoinInstruction(
        decodeDraftInstruction(drafts.pause.response.tx_instructions[1]!, 369),
        reviewed(),
      ),
    ).toThrow("exactly JoinSoracloudHfSharedLease");
  });
});
