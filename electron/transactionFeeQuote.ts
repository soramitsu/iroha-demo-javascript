import {
  buildTransactionPayload,
  publicKeyFromPrivate,
  publicKeyMultihash,
  type AuthorityWitnessJson,
  type CryptoAlgorithm,
} from "@iroha/iroha-js";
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

/**
 * The single-key witness a signed transaction carries. An account ID commits to
 * its key without containing it, so Torii bills and checks the witness itself.
 */
export const buildSingleKeyAuthorityWitness = (
  privateKey: Buffer,
  algorithm: CryptoAlgorithm,
): AuthorityWitnessJson => ({
  kind: "Single",
  payload: publicKeyMultihash(publicKeyFromPrivate(privateKey, { algorithm }), {
    algorithm,
  }),
});

export const buildCanonicalInstructionFeeQuoteRequest = (input: {
  networkId: string;
  authority: string;
  networkPrefix?: number;
  instructions: object[];
  privateKey: Buffer;
  privateKeyAlgorithm: CryptoAlgorithm;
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
    authorityWitness: buildSingleKeyAuthorityWitness(
      input.privateKey,
      input.privateKeyAlgorithm,
    ),
  };
};
