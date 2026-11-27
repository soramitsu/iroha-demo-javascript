import { NetworkId, type ToriiClient } from "@iroha/iroha-js";
import type { SccpSnapshot, SccpSnapshotInput } from "../src/types/sccp";

type SccpReader = Pick<
  ToriiClient,
  "getSccpCapabilitiesV1" | "getSccpRegistryV1" | "listSccpRecentMessagesV1"
>;

/** Bind public peer metadata to the selected network without inferring write authority. */
export const readSccpSnapshot = async (
  client: SccpReader,
  input: SccpSnapshotInput,
): Promise<SccpSnapshot> => {
  const expected = Buffer.from(NetworkId.parse(input.networkId).toBytes())
    .toString("hex")
    .toUpperCase();
  const signal = AbortSignal.timeout(8000);
  const capabilities = await client.getSccpCapabilitiesV1({ signal });
  if (capabilities.network_id !== expected) {
    throw new Error(
      "SCCP endpoint NetworkId does not match the selected network.",
    );
  }
  const [routes, recent] = await Promise.all([
    client.getSccpRegistryV1({ signal }),
    client.listSccpRecentMessagesV1({
      direction: input.direction,
      network: input.network,
      before: input.before,
      limit: input.limit ?? 20,
      signal,
    }),
  ]);
  return { capabilities, routes, recent };
};
