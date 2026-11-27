import { describe, expect, it } from "vitest";
import {
  assertConnectSigningPermission,
  copyConnectPermissions,
  decodeConnectEnvelope,
  encodeConnectEnvelope,
} from "@/utils/soraswapConnectWire";

describe("IrohaConnect v1 wire boundaries", () => {
  it("enforces exact Open signing grants without compatibility defaults", () => {
    const permissions = {
      methods: ["sign_raw", "sign_transaction"],
      events: [],
      resources: ["domain:allowed"],
    };
    const copied = copyConnectPermissions(permissions);
    permissions.methods.length = 0;
    permissions.resources.length = 0;

    expect(copied).toEqual({
      methods: ["sign_raw", "sign_transaction"],
      events: [],
      resources: ["domain:allowed"],
    });
    expect(() =>
      assertConnectSigningPermission(copied, {
        type: "sign_request_raw",
        domainTag: "domain:allowed",
      }),
    ).not.toThrow();
    expect(() =>
      assertConnectSigningPermission(copied, {
        type: "sign_request_raw",
        domainTag: "domain:other",
      }),
    ).toThrow("do not grant raw-signing domain");
    expect(() =>
      assertConnectSigningPermission(null, {
        type: "sign_request_raw",
        domainTag: "domain:allowed",
      }),
    ).toThrow("do not grant sign_raw");
    expect(() =>
      assertConnectSigningPermission(
        {
          methods: ["sign_transaction"],
          events: [],
          resources: null,
        },
        { type: "sign_request_tx" },
      ),
    ).not.toThrow();
    expect(() =>
      assertConnectSigningPermission(copied, {
        type: "sign_request_tx",
      }),
    ).toThrow("requires unrestricted resources");
  });

  it("rejects foreign Norito version, schema, and layout header bytes", () => {
    const valid = encodeConnectEnvelope(1, {
      type: "display_request",
      title: "Review",
      body: "Exact header",
    });
    expect(decodeConnectEnvelope(valid)).toMatchObject({
      seq: 1,
      payload: { type: "display_request" },
    });

    const mutations = [
      { index: 4, value: 1, message: "unsupported Norito version" },
      { index: 5, value: 1, message: "unsupported Norito version" },
      { index: 6, value: valid[6] ^ 0xff, message: "schema mismatch" },
      { index: 22, value: 1, message: "unsupported Norito layout flags" },
      { index: 39, value: 1, message: "unsupported Norito layout flags" },
    ];

    for (const mutation of mutations) {
      const foreign = Uint8Array.from(valid);
      foreign[mutation.index] = mutation.value;
      expect(() => decodeConnectEnvelope(foreign)).toThrow(mutation.message);
    }
  });
});
