import { afterEach, describe, expect, it, vi } from "vitest";
import { currentToriiGovernanceCapabilities } from "./helpers/governanceCapabilitiesFixture";

const accountAddress = vi.hoisted(() => ({
  normalizeCanonicalAccountIdLiteral: vi.fn(),
}));

vi.mock("../electron/accountAddress", () => accountAddress);

const nativeBindingError = () =>
  Object.assign(
    new Error("Native binding required; source verification failed."),
    {
      code: "ERR_IROHA_NATIVE_BINDING",
      nativeStatus: "source_provenance_error",
    },
  );

const NETWORK_ID =
  "hash:5C3E66C94E079079FF4FC46F59810B9C4EC7B2646DD45CE937831C0FDCE20C9B#44D9";

afterEach(() => {
  accountAddress.normalizeCanonicalAccountIdLiteral.mockReset();
});

describe("native binding failures at response decoders", () => {
  it("rethrows only the SDK native binding error", async () => {
    const { rethrowNativeBindingError } = await import(
      "../electron/preload-utils"
    );
    const failure = nativeBindingError();
    expect(() => rethrowNativeBindingError(failure)).toThrow(failure);
    for (const ordinary of [
      new Error("not canonical"),
      Object.assign(new Error("other"), { code: "ERR_OTHER" }),
      { code: "ERR_IROHA_NATIVE_BINDING_NOT" },
      "ERR_IROHA_NATIVE_BINDING",
      null,
      undefined,
    ]) {
      expect(() => rethrowNativeBindingError(ordinary)).not.toThrow();
    }
  });

  it("reports the original native startup error instead of a malformed governance account", async () => {
    const {
      parseGovernanceCapabilitiesV1,
      readGovernanceCapabilitiesIdentityV1,
    } = await import("../electron/governanceCapabilities");
    const capabilities = currentToriiGovernanceCapabilities(NETWORK_ID);

    const failure = nativeBindingError();
    accountAddress.normalizeCanonicalAccountIdLiteral.mockImplementation(() => {
      throw failure;
    });
    expect(() =>
      parseGovernanceCapabilitiesV1(capabilities, NETWORK_ID),
    ).toThrow(failure);

    // An ordinary bad literal still gets the field-specific error.
    accountAddress.normalizeCanonicalAccountIdLiteral.mockImplementation(() => {
      throw new Error("not a canonical I105 account ID");
    });
    expect(() =>
      parseGovernanceCapabilitiesV1(capabilities, NETWORK_ID),
    ).toThrow(
      /citizenship_escrow_account must be an exact Taira account literal/u,
    );

    // The identity observation never reaches the account decoder at all.
    accountAddress.normalizeCanonicalAccountIdLiteral.mockClear();
    expect(readGovernanceCapabilitiesIdentityV1(capabilities)).toEqual({
      networkId: NETWORK_ID,
      networkPrefix: 369,
    });
    expect(
      accountAddress.normalizeCanonicalAccountIdLiteral,
    ).not.toHaveBeenCalled();
  });
});
