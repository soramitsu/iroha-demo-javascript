import { Buffer } from "node:buffer";
import {
  buildCanonicalJsonRequest,
  type CanonicalJsonRequest,
  type CanonicalJsonRequestInput,
} from "@iroha/iroha-js/canonical-request";
import {
  normalizeCryptoAlgorithm,
  publicKeyFromPrivate,
  sign,
} from "@iroha/iroha-js/crypto";

const PUBLIC_KEY_HEADER = "X-Iroha-Public-Key";

export type SignedToriiRequestInput = Omit<
  CanonicalJsonRequestInput,
  "headers" | "nativeIdentity" | "privateKey" | "publicKey" | "sign"
> & {
  headers?: Record<string, string>;
  privateKey: Buffer;
  signingAlgorithm: string;
};

/**
 * Build a Torii request with canonical account authentication.
 *
 * An account ID only commits to its key, so Torii refuses a signed request that
 * does not also name the signing key in `X-Iroha-Public-Key`. The SDK's Node
 * client sends that header, but its JSON request builder leaves it out for
 * browsers, whose CORS preflight would fail. This process is not a browser, so
 * every request the wallet signs itself goes through here.
 */
export const buildSignedToriiRequest = ({
  headers,
  privateKey,
  signingAlgorithm,
  ...request
}: SignedToriiRequestInput): Promise<CanonicalJsonRequest> => {
  const algorithm = normalizeCryptoAlgorithm(signingAlgorithm);
  const publicKey = publicKeyFromPrivate(privateKey, { algorithm });
  return buildCanonicalJsonRequest({
    ...request,
    headers: {
      ...headers,
      [PUBLIC_KEY_HEADER]: Buffer.from(publicKey).toString("base64"),
    },
    publicKey,
    sign: ({ message }) => sign(message, privateKey, { algorithm }),
  });
};
