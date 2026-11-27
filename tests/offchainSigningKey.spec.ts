// @vitest-environment node

import { hkdfSync } from "node:crypto";
import { readFileSync, realpathSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { ed25519 } from "@noble/curves/ed25519";
import { AccountAddress } from "@iroha/iroha-js";
import {
  NetworkId,
  OffchainSignaturePurposeV1,
  TORII_CANONICAL_REQUEST_DOMAIN_TAG,
  verifyOffchainSignatureV1,
} from "@iroha/iroha-js/connect-browser";
import {
  ACCOUNT_SIGNING_KEY_RESPONSE_MAX_BYTES,
  OffchainSigningRefusal,
  WALLET_OFFCHAIN_SIGNING_KEY_DERIVATION_TAG_V1,
  assertConnectRawDomainTagSignable,
  buildConnectRawSigningMessageV1,
  decodeAccountSigningKeyResponse,
  isOffchainSigningRefusal,
  normalizeRegisteredAccountSigningKey,
  signConnectRawRequestV1,
  walletOffchainSigningPublicKeyHexV1,
  withWalletOffchainSigningKeyV1,
} from "../electron/offchainSigningKey";
import { TEST_TAIRA_NETWORK_ID } from "./helpers/networkIdentityFixture";

const ACCOUNT_SEED = Buffer.alloc(32, 0x77);
const ACCOUNT_PUBLIC_KEY = Buffer.from(ed25519.getPublicKey(ACCOUNT_SEED));
// HKDF-SHA-256(IKM = 0x77 * 32, salt = empty,
// info = "iroha:wallet:offchain-signing-key:v1", L = 32) and its public key.
const SIGNING_SEED_HEX =
  "22649589489bb7ed6de6a162881edec2d07b15dbd12c92ab2762353519a73e83";
const SIGNING_PUBLIC_KEY_HEX =
  "c21113bf17d9dc4d254d115f14ff2c9ac08ee570e12d7bd882036aa96283ca9d";
const NETWORK_PREFIX = 369;
const ACCOUNT_ID = AccountAddress.fromAccount({
  publicKey: ACCOUNT_PUBLIC_KEY,
}).toI105(NETWORK_PREFIX);

const multihash = (publicKeyHex: string) =>
  `ed0120${publicKeyHex.toUpperCase()}`;

const sdkRepositoryRoot = (): string =>
  resolve(
    realpathSync(
      process.env.IROHA_JS_SDK_ROOT ??
        resolve(process.cwd(), "node_modules/.cache/iroha-sdk-compat/active"),
    ),
    "../..",
  );

type OffchainVector = {
  case_id: string;
  purpose: number;
  network_id_hex: string;
  account_i105: string;
  generation: number;
  domain_tag: string;
  bytes_hex: string;
  message_hex: string;
};

/** Vectors the Rust data model and the JavaScript SDK both rebuild. */
const sharedVectors = (): OffchainVector[] =>
  JSON.parse(
    readFileSync(
      resolve(
        sdkRepositoryRoot(),
        "fixtures/account/offchain_signing_vectors.json",
      ),
      "utf8",
    ),
  ).cases;

describe("wallet off-chain signing key derivation", () => {
  it("pins the v1 HKDF scheme and never returns the transaction key", () => {
    expect(WALLET_OFFCHAIN_SIGNING_KEY_DERIVATION_TAG_V1).toBe(
      "iroha:wallet:offchain-signing-key:v1",
    );
    const expectedSeed = Buffer.from(
      hkdfSync(
        "sha256",
        ACCOUNT_SEED,
        Buffer.alloc(0),
        Buffer.from("iroha:wallet:offchain-signing-key:v1", "utf8"),
        32,
      ),
    );
    expect(expectedSeed.toString("hex")).toBe(SIGNING_SEED_HEX);

    const derived = withWalletOffchainSigningKeyV1(
      { accountPrivateKey: ACCOUNT_SEED, signingAlgorithm: "ed25519" },
      ({ privateKey, publicKey }) => ({
        seedHex: privateKey.toString("hex"),
        publicKeyHex: publicKey.toString("hex"),
      }),
    );
    expect(derived).toEqual({
      seedHex: SIGNING_SEED_HEX,
      publicKeyHex: SIGNING_PUBLIC_KEY_HEX,
    });
    expect(derived.publicKeyHex).toBe(
      Buffer.from(ed25519.getPublicKey(expectedSeed)).toString("hex"),
    );
    expect(derived.publicKeyHex).not.toBe(ACCOUNT_PUBLIC_KEY.toString("hex"));
    expect(
      walletOffchainSigningPublicKeyHexV1({
        accountPrivateKey: ACCOUNT_SEED,
        signingAlgorithm: "ed25519",
      }),
    ).toBe(SIGNING_PUBLIC_KEY_HEX);
  });

  it("derives the same key from the 64-byte seed+public form and a distinct key per account", () => {
    expect(
      walletOffchainSigningPublicKeyHexV1({
        accountPrivateKey: Buffer.concat([ACCOUNT_SEED, ACCOUNT_PUBLIC_KEY]),
        signingAlgorithm: "ed25519",
      }),
    ).toBe(SIGNING_PUBLIC_KEY_HEX);
    expect(
      walletOffchainSigningPublicKeyHexV1({
        accountPrivateKey: Buffer.alloc(32, 0x78),
        signingAlgorithm: "ed25519",
      }),
    ).not.toBe(SIGNING_PUBLIC_KEY_HEX);
  });

  it("wipes the derived private seed and leaves the caller's key untouched", () => {
    const accountPrivateKey = Buffer.from(ACCOUNT_SEED);
    let derivedSeed: Buffer | null = null;
    withWalletOffchainSigningKeyV1(
      { accountPrivateKey, signingAlgorithm: "ed25519" },
      ({ privateKey }) => {
        derivedSeed = privateKey;
        expect(privateKey.toString("hex")).toBe(SIGNING_SEED_HEX);
      },
    );
    expect(derivedSeed).toEqual(Buffer.alloc(32));
    expect(accountPrivateKey).toEqual(ACCOUNT_SEED);

    let seedAfterThrow: Buffer | null = null;
    expect(() =>
      withWalletOffchainSigningKeyV1(
        { accountPrivateKey, signingAlgorithm: "ed25519" },
        ({ privateKey }) => {
          seedAfterThrow = privateKey;
          throw new Error("operation failed");
        },
      ),
    ).toThrow("operation failed");
    expect(seedAfterThrow).toEqual(Buffer.alloc(32));
  });

  it("refuses non-Ed25519 accounts and malformed account keys", () => {
    // The SDK (or its native binding) owns the malformed-key messages.
    expect(() =>
      walletOffchainSigningPublicKeyHexV1({
        accountPrivateKey: ACCOUNT_SEED,
        signingAlgorithm: "secp256k1",
      }),
    ).toThrow("only for Ed25519 accounts");
    expect(() =>
      walletOffchainSigningPublicKeyHexV1({
        accountPrivateKey: Buffer.alloc(31, 1),
        signingAlgorithm: "ed25519",
      }),
    ).toThrow();
    expect(() =>
      walletOffchainSigningPublicKeyHexV1({
        accountPrivateKey: Buffer.concat([ACCOUNT_SEED, Buffer.alloc(32, 9)]),
        signingAlgorithm: "ed25519",
      }),
    ).toThrow();
  });
});

describe("registered account signing key decoding", () => {
  it("decodes the exact Torii signing-key body through the SDK normalizer", () => {
    expect(ACCOUNT_SIGNING_KEY_RESPONSE_MAX_BYTES).toBe(1_024);
    expect(
      decodeAccountSigningKeyResponse({
        public_key: multihash(SIGNING_PUBLIC_KEY_HEX),
        generation: 3,
      }),
    ).toEqual({ publicKeyHex: SIGNING_PUBLIC_KEY_HEX, generation: 3 });
  });

  it("rejects every other response shape instead of coercing it", () => {
    const publicKey = multihash(SIGNING_PUBLIC_KEY_HEX);
    const malformed: unknown[] = [
      null,
      [],
      "ed0120",
      {},
      { public_key: publicKey },
      { generation: 1 },
      { public_key: publicKey, generation: 1, account: ACCOUNT_ID },
      { public_key: publicKey, generation: "1" },
      { public_key: publicKey, generation: 1.5 },
      { public_key: publicKey, generation: -1 },
      // The first registered key is generation 1; 0 is never an active key.
      { public_key: publicKey, generation: 0 },
      { public_key: publicKey, generation: 0x1_0000_0000 },
      { public_key: `ed0120${SIGNING_PUBLIC_KEY_HEX}`, generation: 1 },
      { public_key: SIGNING_PUBLIC_KEY_HEX.toUpperCase(), generation: 1 },
      { public_key: `${publicKey}00`, generation: 1 },
      { public_key: publicKey.replace("ed0120", "e70121"), generation: 1 },
      { publicKey: Buffer.alloc(32, 1), generation: 1 },
    ];
    for (const payload of malformed) {
      expect(() => decodeAccountSigningKeyResponse(payload)).toThrow();
    }
  });

  it("validates a registered key crossing a wallet boundary", () => {
    expect(
      normalizeRegisteredAccountSigningKey({
        publicKeyHex: SIGNING_PUBLIC_KEY_HEX,
        generation: 0xffff_ffff,
      }),
    ).toEqual({
      publicKeyHex: SIGNING_PUBLIC_KEY_HEX,
      generation: 0xffff_ffff,
    });
    for (const value of [
      null,
      { publicKeyHex: SIGNING_PUBLIC_KEY_HEX.toUpperCase(), generation: 1 },
      { publicKeyHex: SIGNING_PUBLIC_KEY_HEX.slice(2), generation: 1 },
      { publicKeyHex: SIGNING_PUBLIC_KEY_HEX, generation: 0 },
      { publicKeyHex: SIGNING_PUBLIC_KEY_HEX, generation: -0 },
      { publicKeyHex: SIGNING_PUBLIC_KEY_HEX, generation: -1 },
      { publicKeyHex: SIGNING_PUBLIC_KEY_HEX, generation: 0x1_0000_0000 },
      { publicKeyHex: SIGNING_PUBLIC_KEY_HEX, generation: "1" },
    ]) {
      expect(() => normalizeRegisteredAccountSigningKey(value)).toThrow();
    }
  });

  it("recognizes only stable refusal codes", () => {
    const refusal = new OffchainSigningRefusal(
      "SIGNING_KEY_UNAVAILABLE",
      "unavailable",
      { cause: new Error("HTTP 503") },
    );
    expect(isOffchainSigningRefusal(refusal)).toBe(true);
    expect(refusal.code).toBe("SIGNING_KEY_UNAVAILABLE");
    expect((refusal.cause as Error).message).toBe("HTTP 503");
    for (const code of [
      "SIGNING_KEY_REQUIRED",
      "SIGNING_KEY_MISMATCH",
      "SIGNING_KEY_CHANGED",
      "UNSUPPORTED_DOMAIN_TAG",
    ] as const) {
      expect(
        isOffchainSigningRefusal(new OffchainSigningRefusal(code, code)),
      ).toBe(true);
    }
    expect(isOffchainSigningRefusal(new Error("SIGNING_KEY_REQUIRED"))).toBe(
      false,
    );
    expect(
      isOffchainSigningRefusal(
        Object.assign(new Error("other"), {
          name: "OffchainSigningRefusal",
          code: "SIGNING_FAILED",
        }),
      ),
    ).toBe(false);
  });
});

describe("IrohaConnect raw-request envelope", () => {
  const refusalCode = (operation: () => unknown) => {
    try {
      operation();
    } catch (error) {
      return isOffchainSigningRefusal(error) ? error.code : String(error);
    }
    return "no refusal";
  };

  it("rebuilds every shared opaque-bytes vector and refuses the Torii request vector", () => {
    const vectors = sharedVectors();
    expect(vectors.map((vector) => vector.case_id)).toEqual(
      expect.arrayContaining(["connect-raw", "torii-canonical-request"]),
    );
    for (const vector of vectors) {
      const build = () =>
        buildConnectRawSigningMessageV1({
          networkId: NetworkId.fromBytes(
            Buffer.from(vector.network_id_hex, "hex"),
          ).toString(),
          networkPrefix: 753,
          accountId: vector.account_i105,
          generation: vector.generation,
          domainTag: vector.domain_tag,
          bytes: Buffer.from(vector.bytes_hex, "hex"),
        });
      if (vector.purpose === OffchainSignaturePurposeV1.CONNECT_RAW) {
        const message = build();
        expect(Buffer.from(message).toString("hex"), vector.case_id).toBe(
          vector.message_hex,
        );
        expect(message[18], vector.case_id).toBe(
          OffchainSignaturePurposeV1.CONNECT_RAW,
        );
      } else {
        // A Torii canonical-request envelope is never built for Connect.
        expect(vector.domain_tag).toBe(TORII_CANONICAL_REQUEST_DOMAIN_TAG);
        expect(refusalCode(build), vector.case_id).toBe(
          "UNSUPPORTED_DOMAIN_TAG",
        );
      }
    }
  });

  it("signs only under exactly displayable, unreserved domain tags", () => {
    expect(TORII_CANONICAL_REQUEST_DOMAIN_TAG).toBe(
      "iroha:torii:canonical-request:v1",
    );
    for (const domainTag of [
      "example.test",
      "wallet-smoke:raw:v1",
      "iroha-connect/v1/login",
      "iroha:torii:canonical-request:v2",
      "アプリ:login",
    ]) {
      expect(() => assertConnectRawDomainTagSignable(domainTag)).not.toThrow();
    }
    const refused: unknown[] = [
      TORII_CANONICAL_REQUEST_DOMAIN_TAG,
      // Spellings that render like the reserved tag, or like any other tag.
      `\uFEFF${TORII_CANONICAL_REQUEST_DOMAIN_TAG}`,
      `${TORII_CANONICAL_REQUEST_DOMAIN_TAG}\u200B`,
      `iroha:torii:\u200Dcanonical-request:v1`,
      ` ${TORII_CANONICAL_REQUEST_DOMAIN_TAG}`,
      `${TORII_CANONICAL_REQUEST_DOMAIN_TAG}\n`,
      "example\u0000.test",
      "example\u202E.test",
      "cafe\u0301:login",
      "",
      "x".repeat(257),
      undefined,
      7,
    ];
    for (const domainTag of refused) {
      expect(
        refusalCode(() => assertConnectRawDomainTagSignable(domainTag)),
        JSON.stringify(domainTag),
      ).toBe("UNSUPPORTED_DOMAIN_TAG");
    }
  });

  it("never builds a Torii canonical-request envelope", () => {
    const base = {
      networkId: TEST_TAIRA_NETWORK_ID,
      networkPrefix: NETWORK_PREFIX,
      accountId: ACCOUNT_ID,
      generation: 1,
      bytes: Uint8Array.of(1, 2, 3),
    };
    expect(
      refusalCode(() =>
        buildConnectRawSigningMessageV1({
          ...base,
          domainTag: TORII_CANONICAL_REQUEST_DOMAIN_TAG,
        }),
      ),
    ).toBe("UNSUPPORTED_DOMAIN_TAG");
    for (const domainTag of [
      "example.test",
      "iroha:torii:canonical-request:v2",
    ]) {
      expect(buildConnectRawSigningMessageV1({ ...base, domainTag })[18]).toBe(
        OffchainSignaturePurposeV1.CONNECT_RAW,
      );
    }
  });

  it("rejects a noncanonical account, NetworkId, or empty tag", () => {
    const base = {
      networkId: TEST_TAIRA_NETWORK_ID,
      networkPrefix: NETWORK_PREFIX,
      accountId: ACCOUNT_ID,
      generation: 1,
      domainTag: "example.test",
      bytes: Uint8Array.of(1),
    };
    expect(() =>
      buildConnectRawSigningMessageV1({ ...base, networkPrefix: 753 }),
    ).toThrow(/canonical I105/u);
    expect(() =>
      buildConnectRawSigningMessageV1({
        ...base,
        networkId: TEST_TAIRA_NETWORK_ID.toLowerCase(),
      }),
    ).toThrow();
    expect(
      refusalCode(() =>
        buildConnectRawSigningMessageV1({ ...base, domainTag: "" }),
      ),
    ).toBe("UNSUPPORTED_DOMAIN_TAG");
  });
});

describe("IrohaConnect raw-request signing", () => {
  const registered = { publicKeyHex: SIGNING_PUBLIC_KEY_HEX, generation: 4 };
  const request = {
    accountPrivateKey: ACCOUNT_SEED,
    signingAlgorithm: "ed25519",
    networkId: TEST_TAIRA_NETWORK_ID,
    networkPrefix: NETWORK_PREFIX,
    accountId: ACCOUNT_ID,
    signingKey: registered,
  };
  const verify = (input: {
    purpose: 1 | 2;
    domainTag: string;
    bytes: Uint8Array;
    signature: Uint8Array;
    generation?: number;
  }) =>
    verifyOffchainSignatureV1({
      signingKey: {
        public_key: multihash(SIGNING_PUBLIC_KEY_HEX),
        generation: input.generation ?? registered.generation,
      },
      purpose: input.purpose,
      networkId: NetworkId.parse(TEST_TAIRA_NETWORK_ID),
      accountId: ACCOUNT_ID,
      domainTag: input.domainTag,
      bytes: input.bytes,
      signature: input.signature,
    });

  it("signs the envelope with the off-chain key, never the bare bytes or the transaction key", () => {
    const bytes = new TextEncoder().encode("login challenge");
    const signature = signConnectRawRequestV1({
      ...request,
      domainTag: "example.test",
      bytes,
    });
    expect(signature).toHaveLength(64);
    expect(
      verify({
        purpose: OffchainSignaturePurposeV1.CONNECT_RAW,
        domainTag: "example.test",
        bytes,
        signature,
      }),
    ).toBe(true);

    const signingPublicKey = Buffer.from(SIGNING_PUBLIC_KEY_HEX, "hex");
    // Neither key's signature over the bare bytes, and not the transaction
    // key's signature over the envelope.
    expect(ed25519.verify(signature, bytes, signingPublicKey)).toBe(false);
    expect(ed25519.verify(signature, bytes, ACCOUNT_PUBLIC_KEY)).toBe(false);
    const envelope = buildConnectRawSigningMessageV1({
      networkId: TEST_TAIRA_NETWORK_ID,
      networkPrefix: NETWORK_PREFIX,
      accountId: ACCOUNT_ID,
      generation: registered.generation,
      domainTag: "example.test",
      bytes,
    });
    expect(ed25519.verify(signature, envelope, signingPublicKey)).toBe(true);
    expect(ed25519.verify(signature, envelope, ACCOUNT_PUBLIC_KEY)).toBe(false);

    // Bound to the purpose, tag, bytes, and generation.
    expect(
      verify({
        purpose: OffchainSignaturePurposeV1.TORII_CANONICAL_REQUEST,
        domainTag: "example.test",
        bytes,
        signature,
      }),
    ).toBe(false);
    expect(
      verify({
        purpose: OffchainSignaturePurposeV1.CONNECT_RAW,
        domainTag: "other.test",
        bytes,
        signature,
      }),
    ).toBe(false);
    expect(
      verify({
        purpose: OffchainSignaturePurposeV1.CONNECT_RAW,
        domainTag: "example.test",
        bytes,
        signature,
        generation: registered.generation + 1,
      }),
    ).toBe(false);
  });

  it("refuses the reserved Torii canonical-request tag", () => {
    const bytes = new TextEncoder().encode("GET\n/v1/accounts\n\nhash");
    let thrown: unknown;
    try {
      signConnectRawRequestV1({
        ...request,
        domainTag: TORII_CANONICAL_REQUEST_DOMAIN_TAG,
        bytes,
      });
    } catch (error) {
      thrown = error;
    }
    expect(isOffchainSigningRefusal(thrown)).toBe(true);
    expect((thrown as OffchainSigningRefusal).code).toBe(
      "UNSUPPORTED_DOMAIN_TAG",
    );
  });

  it("refuses a registered generation 0", () => {
    expect(() =>
      signConnectRawRequestV1({
        ...request,
        signingKey: { publicKeyHex: SIGNING_PUBLIC_KEY_HEX, generation: 0 },
        domainTag: "example.test",
        bytes: Uint8Array.of(1),
      }),
    ).toThrow("between 1 and 4294967295");
  });

  it("refuses when the registered key is not the wallet's signing key", () => {
    let thrown: unknown;
    try {
      signConnectRawRequestV1({
        ...request,
        signingKey: {
          publicKeyHex: ACCOUNT_PUBLIC_KEY.toString("hex"),
          generation: 1,
        },
        domainTag: "example.test",
        bytes: Uint8Array.of(1),
      });
    } catch (error) {
      thrown = error;
    }
    expect(isOffchainSigningRefusal(thrown)).toBe(true);
    expect((thrown as OffchainSigningRefusal).code).toBe(
      "SIGNING_KEY_MISMATCH",
    );
    expect(() =>
      signConnectRawRequestV1({
        ...request,
        signingKey: { publicKeyHex: "zz", generation: 1 },
        domainTag: "example.test",
        bytes: Uint8Array.of(1),
      }),
    ).toThrow("lowercase-hex Ed25519 public key");
  });
});

describe("preload raw-signing wiring", () => {
  const preload = readFileSync(
    resolve(process.cwd(), "electron/preload.ts"),
    "utf8",
  );
  const between = (startMarker: string, endMarker: string) => {
    const start = preload.indexOf(startMarker);
    const end = preload.indexOf(endMarker, start + startMarker.length);
    expect(start, `missing ${startMarker}`).toBeGreaterThanOrEqual(0);
    expect(end, `missing ${endMarker}`).toBeGreaterThan(start);
    return preload.slice(start, end);
  };

  it("reads the signing key through the transport-bounded lookup on the verified context", () => {
    const lookup = between(
      "const fetchIrohaConnectAccountSigningKey = (",
      "const resolveIrohaConnectOffchainSigningMaterial = async",
    );
    // The boundary verifies the context before every call (see
    // irohaConnectBoundary.spec.ts); the canonical origin and account are
    // re-normalized, and the bounded lookup makes the only request.
    expect(lookup).toContain("verifiedContext: IrohaConnectWalletContext");
    expect(lookup).toContain("fetchRegisteredAccountSigningKey({");
    expect(lookup).toContain(
      "toriiUrl: normalizeBaseUrl(verifiedContext.toriiUrl)",
    );
    expect(lookup).toContain("normalizeCanonicalAccountIdLiteral(");
    // No second, differently bounded transport, vault access or signature.
    expect(lookup).not.toContain("fetchGetResponse(");
    expect(lookup).not.toContain("nodeFetch(");
    expect(lookup).not.toContain("resolveSigningMaterial(");
    expect(lookup).not.toContain("canonicalToriiJsonRequest(");
  });

  it("requires the approved context exactly before any vault access in every signer", () => {
    const exactContext = between(
      "const assertApprovedIrohaConnectSigningContext = async",
      "const signExactIrohaConnectMessage = async",
    );
    expect(exactContext).toContain("requireSameIrohaConnectWalletContext(");
    expect(exactContext).toContain(
      "await assertIrohaConnectWalletContext(approvedContext)",
    );

    const signers = [
      between(
        "const signExactIrohaConnectMessage = async",
        "const fetchIrohaConnectAccountSigningKey = (",
      ),
      between(
        "const resolveIrohaConnectOffchainSigningMaterial = async",
        "const resolveIrohaConnectWalletSigningPublicKey = async",
      ),
    ];
    for (const signer of signers) {
      const exact = signer.indexOf(
        "await assertApprovedIrohaConnectSigningContext(context)",
      );
      const vault = signer.indexOf("resolveSigningMaterial({");
      expect(exact).toBeGreaterThanOrEqual(0);
      expect(vault).toBeGreaterThan(exact);
      // Signing uses the approved context, never a re-observed one.
      expect(signer).toContain("accountId: approvedContext.accountId");
      expect(signer).not.toContain("verifiedContext");
      expect(signer).not.toContain("assertIrohaConnectWalletContext(");
    }
  });

  it("derives and uses the signing key only inside wiped private-key scopes", () => {
    const signer = between(
      "const resolveIrohaConnectOffchainSigningMaterial = async",
      "const irohaConnectBoundary =",
    );
    expect(signer.match(/withPrivateKeyBuffer\(/gu)).toHaveLength(2);
    expect(signer).toContain("walletOffchainSigningPublicKeyHexV1({");
    expect(signer).toContain("signConnectRawRequestV1({");
    // The envelope binds the approved session's NetworkId and account.
    expect(signer).toContain("networkId: approvedContext.networkId");
    expect(signer).toContain("networkPrefix: approvedContext.networkPrefix");
    expect(signer).not.toContain("verifiedContext");
    // Raw bytes never reach the controller-key signer.
    expect(signer).not.toContain("signExactIrohaConnectMessage(");
    expect(signer).not.toContain("privateKeyHex:");

    const wiring = between(
      "const irohaConnectBoundary = new IrohaConnectBoundary({",
      "const api: IrohaBridge = {",
    );
    expect(wiring).toContain("sign: signExactIrohaConnectMessage,");
    expect(wiring).toContain(
      "resolveAccountSigningKey: fetchIrohaConnectAccountSigningKey,",
    );
    expect(wiring).toContain(
      "walletSigningPublicKey: resolveIrohaConnectWalletSigningPublicKey,",
    );
    expect(wiring).toContain("signRaw: signIrohaConnectRawRequest,");
  });
});
