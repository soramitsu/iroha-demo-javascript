import type { SccpSnapshot } from "@/types/sccp";

export const SCCP_NETWORK_ID =
  "hash:4978D0BD15FC32B834672B27BBD8A03653B1DF060A1EEE7E9374D29AF3886D91#6774";
export const SCCP_NETWORK_HEX =
  "4978D0BD15FC32B834672B27BBD8A03653B1DF060A1EEE7E9374D29AF3886D91";
const HASH = "AB".repeat(32);
const ACCOUNT =
  "testQｺ6cﾌn8ﾋjagKｼヱﾄｸEﾒﾍCaｳ4ﾕiX9dﾆhiﾗcﾏn4CxKcnP7ﾋ8ﾚｻ9ｵtｿﾅｸYﾏtK1ｼEDA664";

export const sccpSnapshot = (): SccpSnapshot => ({
  capabilities: {
    network_id: SCCP_NETWORK_HEX,
    consensus_instance: HASH,
    finality: {
      x_layout_id: "11".repeat(16),
      dst_sig: "22".repeat(43),
      result_tag: "33".repeat(24),
      result_body_tag: "44".repeat(29),
    },
    current_generation: null,
    coalition_slashable_floor: null,
    liability_clock: 0,
    forgery_max_generation: null,
    pause_panel_ids: null,
    parliament_binding_ballot_available: false,
    reconciliation_available: false,
    parameters: null,
    committed_height: 9007199254740993n,
    light_client_profiles: [],
    chain_id: "test-chain",
    profiles: [],
    profiles_policy_hash: HASH,
    limits: {
      recent_messages: 50,
      outbound_page: 256,
      controls_page: 64,
      rotations_page: 16,
    },
    path_templates: [
      "/v1/sccp/capabilities",
      "/v1/sccp/registry",
      "/v1/sccp/messages/recent",
    ],
  },
  routes: [
    {
      network: { network: "ethereum_mainnet", profile: null },
      route_id: "taira_eth_xor",
      escrow: ACCOUNT,
      stranded: "0",
      revisions: {
        "1": {
          revision: 1,
          deployment: {
            family: "evm",
            deployment: { address: "11".repeat(20), runtime_code_hash: HASH },
          },
          destination_word: HASH,
          initial_committee: {
            generation: 1,
            committee_root: HASH,
            start_height: 1,
            until_ms: 1000,
          },
          activation: { activation: "paused", detail: null },
          destination_frozen: false,
          destination_paused: true,
          next_control_nonce: 1,
          max_wrapped_supply: "1000",
          liability: "100",
          next_outbound_nonce: 1,
          registered_at_height: 1,
          forgery_floor: 0,
          quarantine: null,
          ever_activated: true,
        },
      },
    },
  ],
  recent: {
    messages: [
      {
        direction: "outbound",
        detail: {
          message_id: HASH,
          record: {
            network: { network: "ethereum_mainnet", profile: null },
            revision: 1,
            nonce: 0,
            height: 9007199254740993n,
            commitment_index: 0,
            deadline_ms: 1000,
            sender: ACCOUNT,
            amount: "100",
            payload: "AgGquw==",
            leaf: HASH,
            status: { status: "recorded", detail: null },
          },
          state: {
            state: "recorded",
            detail: { deadline_ms: 1000, provable: false },
          },
        },
      },
    ],
    next_before: "12:0",
  },
});
