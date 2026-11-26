// @vitest-environment node

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { brotliDecompressSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import * as transactionCodec from "@iroha/iroha-js/transaction-codec";
import {
  irohaTransactionPayloadHash,
  normalizeGameSettlementInspection,
  peekGameExecutionInstruction,
  reviewConnectTransactionPayload,
  type ConnectTransactionDecoder,
} from "../electron/connectTransactionReview";
import {
  connectTransactionReviewDigestHex,
  connectTransactionReviewRows,
  formatConnectTransactionReviewLines,
  isConnectTransactionReview,
  isExecutionRequestTransactionReview,
} from "@/utils/connectTransactionReview";

const FIXTURE = join(__dirname, "fixtures/sora-cars-settlement-20261120");
const manifest = JSON.parse(
  readFileSync(join(FIXTURE, "capture.json"), "utf8"),
);
const payload = brotliDecompressSync(
  readFileSync(join(FIXTURE, "unsigned-settlement.nrt.br")),
);
const payloadHashHex = Buffer.from(
  irohaTransactionPayloadHash(payload),
).toString("hex");

/** The exact object the successor SDK inspector returns for this fixture. */
const inspection = () => ({
  schema: "iroha.game-settlement-transaction-review.v1",
  networkId: manifest.networkId,
  authority: manifest.authority,
  authorityPublicKeyHex:
    manifest.publicTestVectors.authorityEd25519PublicKeyHex,
  payloadByteLength: payload.length,
  payloadHashHex,
  creationTimeMs: "1",
  ttlMs: "120000",
  admissionIntent: "QueuePlanSynced",
  instructionWireId: "iroha.instruction.v1::game::SettleGameSessionV1",
  settlement: {
    sessionId: manifest.displayFields.session.value,
    profileId: manifest.displayFields.profile.value,
    outcomeCommitment: manifest.displayFields.outcomeCommitment.value,
    manifestCommitment: `game384:${"3F".repeat(48)}`,
    admissionCommitment: `game384:${"46".repeat(48)}`,
    transcriptRoot: `game384:${"35".repeat(48)}`,
    disputeCommitment: `game384:${"00".repeat(48)}`,
    terminalTick: 8100,
    winnerSlots: [0, 1],
    resultByteLength: 199,
    proofEnvelopeByteLength: 2_719_196,
    proofByteLength: 2_718_775,
  },
  fee: {
    payer: { kind: "authority", account: manifest.authority },
    chargeLimits: [
      {
        kind: "nexus",
        assetDefinitionId: manifest.displayFields.feeAsset.value,
        maxAmount: manifest.displayFields.maximumFee.value,
      },
    ],
    gasLimit: null,
  },
});

const unusedDecoder = {
  inspectPayload: () => {
    throw new Error("the generic inspector must not see a settlement");
  },
  decodeInstructionArchive: () => {
    throw new Error("the native decoder must not see a settlement");
  },
};

const review = (
  inspect: ConnectTransactionDecoder["inspectGameSettlement"],
  overrides: Partial<{ authority: string; networkId: string }> = {},
  bytes: Uint8Array = payload,
) =>
  reviewConnectTransactionPayload({
    payloadBytes: bytes,
    expectedAuthority: overrides.authority ?? manifest.authority,
    expectedNetworkId: overrides.networkId ?? manifest.networkId,
    networkPrefix: manifest.networkPrefix,
    decoder: { ...unusedDecoder, inspectGameSettlement: inspect },
  });

const fieldMap = (fields: { label: string; value: string }[]) =>
  new Map(fields.map(({ label, value }) => [label, value]));

// Compact (LEB128) length-prefixed field, the framing the payload uses.
const field = (bytes: Uint8Array) => {
  const prefix: number[] = [];
  let length = bytes.length;
  do {
    let byte = length & 0x7f;
    length >>>= 7;
    if (length > 0) byte |= 0x80;
    prefix.push(byte);
  } while (length > 0);
  return Buffer.concat([Buffer.from(prefix), Buffer.from(bytes)]);
};
const u32 = (value: number) => {
  const out = Buffer.alloc(4);
  out.writeUInt32LE(value);
  return out;
};
const u64 = (value: number) => {
  const out = Buffer.alloc(8);
  out.writeBigUInt64LE(BigInt(value));
  return out;
};
const instructionArchive = (wireId: string) =>
  Buffer.concat([field(field(Buffer.from(wireId))), field(Buffer.of(0))]);
const payloadWithInstructions = (wireIds: string[]) =>
  Buffer.concat([
    field(Buffer.alloc(4)),
    field(Buffer.alloc(4)),
    field(u64(1)),
    field(
      Buffer.concat([
        u32(0),
        field(
          Buffer.concat([
            u64(wireIds.length),
            ...wireIds.map((wireId) => field(instructionArchive(wireId))),
          ]),
        ),
      ]),
    ),
  ]);

describe("game settlement routing", () => {
  it("routes the fixture's sole SettleGameSessionV1 to the settlement review", () => {
    expect(peekGameExecutionInstruction(payload)).toBe("sole_settlement");
  });

  it("treats a settlement beside another instruction as embedded", () => {
    expect(
      peekGameExecutionInstruction(
        payloadWithInstructions([
          "iroha.instruction.v1::game::SettleGameSessionV1",
          "iroha.transfer",
        ]),
      ),
    ).toBe("embedded");
    expect(
      peekGameExecutionInstruction(
        payloadWithInstructions([
          "iroha.instruction.v1::game::VerifyExecutionProofV1",
        ]),
      ),
    ).toBe("embedded");
    expect(
      peekGameExecutionInstruction(payloadWithInstructions(["iroha.transfer"])),
    ).toBe("none");
    expect(peekGameExecutionInstruction(Buffer.from("not a payload"))).toBe(
      "none",
    );
  });

  it("refuses an embedded settlement instead of showing a generic review", () => {
    expect(() =>
      review(
        () => inspection(),
        {},
        payloadWithInstructions([
          "iroha.transfer",
          "iroha.instruction.v1::game::SettleGameSessionV1",
        ]),
      ),
    ).toThrow(/must be the transaction's only instruction/u);
  });
});

describe("game settlement review", () => {
  it("shows the session, profile, outcome, winners and fee from the SDK inspection", () => {
    const { review: result, payloadHash } = review(() => inspection());
    expect(Buffer.from(payloadHash).toString("hex")).toBe(
      manifest.payloadHashHex,
    );
    expect(isConnectTransactionReview(result)).toBe(true);
    expect(isExecutionRequestTransactionReview(result)).toBe(true);
    expect(result).toMatchObject({
      networkId: manifest.networkId,
      authority: manifest.authority,
      payloadHashHex: manifest.payloadHashHex,
      payloadByteLength: 2_719_809,
      creationTimeMs: "1",
      ttlMs: "120000",
      executable: "instructions",
      warnings: [],
    });
    const [instruction] = result.instructions;
    expect(instruction).toMatchObject({
      index: 1,
      kind: "game_settlement",
      wireId: "iroha.instruction.v1::game::SettleGameSessionV1",
      title: "Settle game session",
      warning: null,
    });
    const fields = fieldMap(instruction!.fields);
    for (const expected of Object.values(manifest.displayFields) as {
      label: string;
      value: string;
    }[]) {
      expect(fields.get(expected.label)).toBe(expected.value);
    }
    expect(fields.get("Terminal tick")).toBe("8100");
    expect(fields.get("Gas limit")).toBe("Not set");
    expect(fields.get("Admission")).toBe("QueuePlanSynced");
    expect(fields.get("Payout recipients")).toMatch(
      /names slots, not accounts/u,
    );
    // Each bound term is its own renderer row and native-dialog line.
    const rows = connectTransactionReviewRows(result);
    for (const expected of Object.values(manifest.displayFields) as {
      label: string;
      value: string;
    }[]) {
      expect(rows).toContainEqual(
        expect.objectContaining({
          label: expected.label,
          value: expected.value,
        }),
      );
    }
    expect(formatConnectTransactionReviewLines(result)).toContain(
      `Review digest: ${connectTransactionReviewDigestHex(result)}`,
    );
  });

  it("passes the paired identity and session network to the SDK inspector", () => {
    let seen: unknown;
    review((bytes, constraints) => {
      seen = { length: bytes.length, ...constraints };
      return inspection();
    });
    expect(seen).toEqual({
      length: payload.length,
      expectedAuthority: manifest.authority,
      expectedNetworkId: manifest.networkId,
      networkPrefix: 753,
    });
  });

  it.each([
    [
      "authority_mismatch",
      /^The transaction authority is not the paired account: /u,
    ],
    [
      "network_id_mismatch",
      /^The transaction NetworkId is not this session's hash:97104D6D/u,
    ],
    [
      "malformed_instruction",
      /^The transaction payload is not a reviewable game settlement: /u,
    ],
  ])("maps SDK error %s", (code, expected) => {
    expect(() =>
      review(() => {
        throw Object.assign(new TypeError("sdk detail"), { code });
      }),
    ).toThrow(expected);
  });

  it("refuses settlements when the decoder has no settlement inspector", () => {
    expect(() =>
      reviewConnectTransactionPayload({
        payloadBytes: payload,
        expectedAuthority: manifest.authority,
        expectedNetworkId: manifest.networkId,
        networkPrefix: 753,
        decoder: unusedDecoder,
      }),
    ).toThrow(/no native game settlement inspector/u);
  });

  it("matches what the selected SDK can do with the real fixture", () => {
    const sdkHasInspector =
      typeof (transactionCodec as Record<string, unknown>)
        .inspectGameSettlementTransactionPayloadV1 === "function";
    // The maintained SDK must refuse; the reviewed successor must not reach
    // here through this test (its full-size decode is the saved-capture gate).
    if (!sdkHasInspector) {
      expect(() =>
        reviewConnectTransactionPayload({
          payloadBytes: payload,
          expectedAuthority: manifest.authority,
          expectedNetworkId: manifest.networkId,
          networkPrefix: 753,
        }),
      ).toThrow(/cannot review native game settlements/u);
    } else {
      expect(sdkHasInspector).toBe(true);
    }
  });

  it("warns, and leaves the corridor closed, when no maximum fee is bound", () => {
    const { review: result } = review(() => {
      const value = inspection();
      value.fee.chargeLimits = [];
      return value;
    });
    const fields = fieldMap(result.instructions[0]!.fields);
    expect(fields.get("Maximum fee")).toBe("No maximum bound");
    expect(result.instructions[0]!.warning).toMatch(
      /does not bind a maximum fee/u,
    );
    expect(isExecutionRequestTransactionReview(result)).toBe(false);
  });

  it("names a sponsored fee payer and its program", () => {
    const { review: result } = review(() => {
      const value: Omit<ReturnType<typeof inspection>, "fee"> & {
        fee: Omit<ReturnType<typeof inspection>["fee"], "payer"> & {
          payer: Record<string, string>;
        };
      } = inspection();
      value.fee.payer = {
        kind: "sponsor",
        sponsor: manifest.wrongAuthority,
        programName: "race_fees",
        programRevision: "3",
      };
      return value;
    });
    expect(fieldMap(result.instructions[0]!.fields).get("Fee payer")).toBe(
      `${manifest.wrongAuthority} (sponsor program race_fees, revision 3)`,
    );
  });
});

describe("game settlement inspection normalization", () => {
  const expected = {
    networkId: manifest.networkId,
    authority: manifest.authority,
    payloadHashHex,
    payloadByteLength: payload.length,
  };
  const mutate = (edit: (value: Record<string, any>) => void) => {
    const value = structuredClone(inspection()) as Record<string, any>;
    edit(value);
    return () => normalizeGameSettlementInspection(value, expected);
  };

  it("accepts the exact SDK result", () => {
    expect(
      normalizeGameSettlementInspection(inspection(), expected),
    ).toMatchObject({
      winnerSlots: [0, 1],
      gasLimit: null,
    });
  });

  it.each<[string, (value: Record<string, any>) => void, RegExp]>([
    ["schema", (v) => (v.schema = "x"), /unknown schema/u],
    ["extra key", (v) => (v.extra = 1), /unexpected shape/u],
    [
      "network",
      (v) => (v.networkId = manifest.wrongNetworkId),
      /different NetworkId/u,
    ],
    [
      "authority",
      (v) => (v.authority = manifest.wrongAuthority),
      /different authority/u,
    ],
    [
      "payload hash",
      (v) => (v.payloadHashHex = "00".repeat(32)),
      /exact payload bytes/u,
    ],
    [
      "payload length",
      (v) => (v.payloadByteLength -= 1),
      /exact payload bytes/u,
    ],
    ["admission", (v) => (v.admissionIntent = "Ordinary"), /QueuePlanSynced/u],
    [
      "instruction",
      (v) => (v.instructionWireId = "iroha.transfer"),
      /another instruction/u,
    ],
    [
      "session literal",
      (v) => (v.settlement.sessionId = "hash:00"),
      /session is not canonical/u,
    ],
    [
      "outcome literal",
      (v) => (v.settlement.outcomeCommitment = "game384:AB"),
      /outcome commitment is not canonical/u,
    ],
    [
      "winner order",
      (v) => (v.settlement.winnerSlots = [1, 0]),
      /strictly ascending/u,
    ],
    [
      "winner range",
      (v) => (v.settlement.winnerSlots = [256]),
      /out of range/u,
    ],
    [
      "fee payer kind",
      (v) => (v.fee.payer = { kind: "other" }),
      /payer is unknown/u,
    ],
    [
      "fee payer account",
      (v) => (v.fee.payer.account = manifest.wrongAuthority),
      /not the paired account/u,
    ],
    [
      "fee asset",
      (v) => (v.fee.chargeLimits[0].assetDefinitionId = "0OIl"),
      /fee asset is not canonical/u,
    ],
    [
      "maximum fee",
      (v) => (v.fee.chargeLimits[0].maxAmount = "-1"),
      /maximum fee is not canonical/u,
    ],
    [
      "gas limit",
      (v) => (v.fee.gasLimit = "01"),
      /gas limit is not canonical/u,
    ],
    [
      "control character",
      (v) => (v.settlement.manifestCommitment = "a‮b"),
      /manifest commitment is not canonical/u,
    ],
    [
      "proof length",
      (v) => (v.settlement.proofByteLength = payload.length + 1),
      /proof length is out of range/u,
    ],
  ])("rejects a changed %s", (_name, edit, message) => {
    expect(mutate(edit)).toThrow(message);
  });
});
