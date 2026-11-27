import type {
  SccpCapabilitiesV1,
  SccpRouteV1,
  SccpRecentMessagesV1,
  SccpRecentMessagesOptionsV1,
} from "@iroha/iroha-js";

export type SccpSnapshotInput = Omit<SccpRecentMessagesOptionsV1, "signal"> & {
  toriiUrl: string;
  networkId: string;
};

/** Public peer metadata only; this is not bridge readiness or verified evidence. */
export interface SccpSnapshot {
  capabilities: SccpCapabilitiesV1;
  routes: SccpRouteV1[];
  recent: SccpRecentMessagesV1;
}

export interface SccpBridge {
  getSccpSnapshot(input: SccpSnapshotInput): Promise<SccpSnapshot>;
}
