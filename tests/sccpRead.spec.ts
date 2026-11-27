import { describe, expect, it, vi } from "vitest";
import { readSccpSnapshot } from "../electron/sccpRead";
import { sccpSnapshot, SCCP_NETWORK_ID } from "./helpers/sccpSnapshot";

const reader = () => {
  const fixture = sccpSnapshot();
  return {
    getSccpCapabilitiesV1: vi.fn().mockResolvedValue(fixture.capabilities),
    getSccpRegistryV1: vi.fn().mockResolvedValue(fixture.routes),
    listSccpRecentMessagesV1: vi.fn().mockResolvedValue(fixture.recent),
  };
};
const input = { toriiUrl: "https://torii.example", networkId: SCCP_NETWORK_ID };

describe("SCCP read boundary", () => {
  it("uses only typed public reads with one deadline and returns native records unchanged", async () => {
    const client = reader();
    const result = await readSccpSnapshot(client, {
      ...input,
      direction: "inbound",
      network: "ton-mainnet",
      before: `1:${"ab".repeat(32)}`,
      limit: 10,
    });
    expect(result.capabilities.committed_height).toBe(9007199254740993n);
    const signal = client.getSccpCapabilitiesV1.mock.calls[0][0].signal;
    expect(signal).toBeInstanceOf(AbortSignal);
    expect(client.getSccpRegistryV1).toHaveBeenCalledWith({ signal });
    expect(client.listSccpRecentMessagesV1).toHaveBeenCalledWith({
      direction: "inbound",
      network: "ton-mainnet",
      before: `1:${"ab".repeat(32)}`,
      limit: 10,
      signal,
    });
  });
  it("rejects mismatched network bytes before loading registry or activity", async () => {
    const client = reader();
    const fixture = sccpSnapshot().capabilities;
    fixture.network_id = "AB".repeat(32);
    client.getSccpCapabilitiesV1.mockResolvedValue(fixture);
    await expect(readSccpSnapshot(client, input)).rejects.toThrow("NetworkId");
    expect(client.getSccpRegistryV1).not.toHaveBeenCalled();
    expect(client.listSccpRecentMessagesV1).not.toHaveBeenCalled();
  });
  it("rejects a chain label in place of NetworkId before any request", async () => {
    const client = reader();
    await expect(
      readSccpSnapshot(client, { ...input, networkId: "taira" }),
    ).rejects.toThrow();
    expect(client.getSccpCapabilitiesV1).not.toHaveBeenCalled();
  });
  it("propagates unavailable records without a fabricated empty fallback", async () => {
    const client = reader();
    client.getSccpRegistryV1.mockRejectedValue(new Error("unavailable"));
    await expect(readSccpSnapshot(client, input)).rejects.toThrow(
      "unavailable",
    );
  });
});
