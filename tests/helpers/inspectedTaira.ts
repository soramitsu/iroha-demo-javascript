import { TAIRA_CHAIN_PRESET as preset } from "../../src/constants/chains";
import { TEST_TAIRA_NETWORK_ID } from "./networkIdentityFixture";

export const TAIRA_CHAIN_PRESET = {
  ...preset,
  connection: { ...preset.connection, networkId: TEST_TAIRA_NETWORK_ID },
};
export { TEST_TAIRA_NETWORK_ID as TAIRA_NETWORK_ID };
