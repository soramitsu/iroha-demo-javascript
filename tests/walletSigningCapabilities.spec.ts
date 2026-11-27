import { describe, expect, it } from "vitest";
import type { AccountCapabilitiesV1 } from "@iroha/iroha-js";
import { resolveWalletSigningCapabilities } from "../electron/walletSigningCapabilities";
import { TAIRA_CHAIN_PRESET } from "./helpers/inspectedTaira";

const context = {
  toriiUrl: TAIRA_CHAIN_PRESET.connection.toriiUrl,
  networkId: TAIRA_CHAIN_PRESET.connection.networkId,
  networkPrefix: TAIRA_CHAIN_PRESET.connection.networkPrefix,
};
const capabilities: AccountCapabilitiesV1 = {
  schema_version: 1,
  network_id: context.networkId,
  network_prefix: context.networkPrefix,
  allowed_signing: ["secp256k1", "ed25519"],
};

describe("wallet account bootstrap capabilities", () => {
  it("defaults to the wallet's preferred admitted algorithm after intersecting complete wallet and runtime support", () => {
    expect(
      resolveWalletSigningCapabilities(context, capabilities, [
        "secp256k1",
        "ed25519",
        "ml-dsa",
      ]),
    ).toEqual([{ id: "ed25519", label: "Ed25519", isDefault: true }]);
  });

  it("does not read the endpoint's advertised order as a signer preference", () => {
    const runtime = ["secp256k1", "ed25519"];
    expect(
      resolveWalletSigningCapabilities(
        context,
        { ...capabilities, allowed_signing: ["ed25519", "secp256k1"] },
        runtime,
      ),
    ).toEqual(resolveWalletSigningCapabilities(context, capabilities, runtime));
  });

  it.each([
    { network_id: `${context.networkId}wrong` },
    { network_prefix: context.networkPrefix + 1 },
  ])("rejects conflicting endpoint identity %j", (changed) => {
    expect(() =>
      resolveWalletSigningCapabilities(
        context,
        { ...capabilities, ...changed },
        ["ed25519"],
      ),
    ).toThrow("does not match");
  });

  it("rejects a noncanonical configured NetworkId instead of silently trimming it", () => {
    expect(() =>
      resolveWalletSigningCapabilities(
        { ...context, networkId: ` ${context.networkId}` },
        capabilities,
        ["ed25519"],
      ),
    ).toThrow("does not match");
  });

  it("does not substitute an admitted algorithm that the wallet cannot use", () => {
    expect(() =>
      resolveWalletSigningCapabilities(context, capabilities, ["secp256k1"]),
    ).toThrow("admits no signing algorithm this wallet supports");
  });

  it("does not enable a locally supported algorithm absent from endpoint admission", () => {
    expect(() =>
      resolveWalletSigningCapabilities(
        context,
        { ...capabilities, allowed_signing: ["secp256k1"] },
        ["ed25519"],
      ),
    ).toThrow("admits no signing algorithm this wallet supports");
  });
});
