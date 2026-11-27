import type {
  IrohaConnectBoundaryDependencies,
  IrohaConnectWalletContext,
} from "../../electron/irohaConnectBoundary";
import {
  signConnectRawRequestV1,
  walletOffchainSigningPublicKeyHexV1,
  type RegisteredAccountSigningKey,
} from "../../electron/offchainSigningKey";

type RawSigningDependencies = Pick<
  IrohaConnectBoundaryDependencies,
  "resolveAccountSigningKey" | "walletSigningPublicKey" | "signRaw"
>;

/** The record Torii serves once the wallet's derived signing key is registered. */
export const registeredWalletSigningKey = (
  accountPrivateKey: Uint8Array,
  generation = 1,
): RegisteredAccountSigningKey => ({
  publicKeyHex: walletOffchainSigningPublicKeyHexV1({
    accountPrivateKey,
    signingAlgorithm: "ed25519",
  }),
  generation,
});

/** Torii JSON body of `GET /v1/accounts/{account_id}/signing-key`. */
export const signingKeyResponseBody = (key: RegisteredAccountSigningKey) => ({
  public_key: `ed0120${key.publicKeyHex.toUpperCase()}`,
  generation: key.generation,
});

/**
 * The wallet's production raw-signing path (derived off-chain key over the
 * off-chain envelope) for a test account key. Committed state defaults to an
 * account without a registered signing key.
 */
export const walletRawSigningDependencies = (input: {
  accountPrivateKey: Uint8Array;
  resolveAccountSigningKey?: RawSigningDependencies["resolveAccountSigningKey"];
}): RawSigningDependencies => ({
  resolveAccountSigningKey:
    input.resolveAccountSigningKey ?? (async () => null),
  walletSigningPublicKey: async () =>
    walletOffchainSigningPublicKeyHexV1({
      accountPrivateKey: input.accountPrivateKey,
      signingAlgorithm: "ed25519",
    }),
  signRaw: async (context: IrohaConnectWalletContext, request) => {
    const signature = signConnectRawRequestV1({
      accountPrivateKey: input.accountPrivateKey,
      signingAlgorithm: "ed25519",
      networkId: context.networkId,
      networkPrefix: context.networkPrefix,
      accountId: context.accountId,
      signingKey: request.signingKey,
      domainTag: request.domainTag,
      bytes: request.bytes,
    });
    return {
      algorithmCode: 0,
      algorithmLabel: "Ed25519",
      signatureHex: signature.toString("hex"),
      signatureBase64: signature.toString("base64"),
    };
  },
});
