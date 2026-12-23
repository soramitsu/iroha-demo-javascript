// @vitest-environment node

import { Buffer } from "node:buffer";
import { describe, expect, it } from "vitest";
import { NetworkId } from "@iroha/iroha-js";
import { canonicalRequestSignatureMessage } from "@iroha/iroha-js/canonical-request";
import { publicKeyFromPrivate, verifyEd25519 } from "@iroha/iroha-js/crypto";
import { deriveAccountAddressView } from "../electron/accountAddress";
import { buildSignedToriiRequest } from "../electron/signedToriiRequest";

const privateKey = Buffer.alloc(32, 7);
const publicKey = Buffer.from(
  publicKeyFromPrivate(privateKey, { algorithm: "ed25519" }),
);
const networkId = NetworkId.fromBytes(new Uint8Array(32).fill(17));
const { accountId } = deriveAccountAddressView({
  publicKeyHex: publicKey.toString("hex"),
  networkPrefix: 369,
});

describe("signed Torii requests", () => {
  it("names the signing key that the account ID commits to and signs with it", async () => {
    const request = await buildSignedToriiRequest({
      accountId,
      networkId,
      method: "POST",
      path: "/v1/subscriptions",
      baseUrl: "https://torii.example",
      body: { authority: accountId },
      headers: { Accept: "application/json" },
      privateKey,
      signingAlgorithm: "ed25519",
    });
    const headers = new Headers(request.headers);

    expect(headers.get("accept")).toBe("application/json");
    expect(headers.get("x-iroha-public-key")).toBe(
      publicKey.toString("base64"),
    );
    const message = canonicalRequestSignatureMessage({
      networkId,
      method: "POST",
      path: "/v1/subscriptions",
      query: new URLSearchParams(),
      body: Buffer.from(request.body as string),
      timestampMs: Number(headers.get("x-iroha-timestamp-ms")),
      nonce: headers.get("x-iroha-nonce")!,
    });
    expect(
      verifyEd25519(
        message,
        Buffer.from(headers.get("x-iroha-signature")!, "base64"),
        publicKey,
      ),
    ).toBe(true);
  });
});
