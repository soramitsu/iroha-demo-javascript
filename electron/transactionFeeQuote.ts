import { buildTransactionPayload } from "@iroha/iroha-js";
import { normalizeCanonicalAccountIdLiteral } from "./accountAddress";
import { parseNetworkId } from "../src/utils/networkId";

type Instruction = Record<string, unknown>;
type InstructionFactory = (authority: string) => Instruction;

export const resolveCanonicalInstructionWireInput = (input: {
  authorityAccountId: string;
  networkPrefix?: number;
  instruction: Instruction | InstructionFactory;
}) => {
  const authority = normalizeCanonicalAccountIdLiteral(
    input.authorityAccountId,
    "authorityAccountId",
    input.networkPrefix,
  );
  return {
    authority,
    instruction:
      typeof input.instruction === "function"
        ? input.instruction(authority)
        : input.instruction,
  };
};

export const buildCanonicalInstructionFeeQuoteRequest = (input: {
  networkId: string;
  authority: string;
  networkPrefix?: number;
  instructions: object[];
  privateKey: Buffer;
  metadata?: Record<string, unknown>;
  creationTimeMs?: number;
  ttlMs?: number;
  nonce?: number;
}) => {
  const authority = normalizeCanonicalAccountIdLiteral(
    input.authority,
    "authority",
    input.networkPrefix,
  );
  const payload = buildTransactionPayload({
    networkId: parseNetworkId(input.networkId, "networkId"),
    authority,
    instructions: input.instructions,
    feePayment: { payer: "authority", chargeLimits: [] },
    metadata: input.metadata,
    creationTimeMs: input.creationTimeMs,
    ttlMs: input.ttlMs,
    nonce: input.nonce,
  });
  return {
    authority,
    payload,
    canonicalAuth: {
      accountId: authority,
      privateKey: input.privateKey,
    },
  };
};
