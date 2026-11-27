/** Exact release origins and display profiles. A match still requires live identity evidence. */
export const TAIRA_TORII_URL = "https://taira.sora.org";
export const TAIRA_CHAIN_ID = "fc56984b-2be7-431d-840e-21514d1883f0";
export const TAIRA_NETWORK_PREFIX = 369;
export const MINAMOTO_TORII_URL = "https://minamoto.sora.org";
export const MINAMOTO_CHAIN_ID = "00000000-0000-0000-0000-000000000000";
export const MINAMOTO_NETWORK_PREFIX = 753;
export const isReleaseWriteProfile = (
  toriiUrl: string,
  chainId: string,
  networkPrefix: number,
) =>
  (toriiUrl === TAIRA_TORII_URL &&
    chainId === TAIRA_CHAIN_ID &&
    networkPrefix === TAIRA_NETWORK_PREFIX) ||
  (toriiUrl === MINAMOTO_TORII_URL &&
    chainId === MINAMOTO_CHAIN_ID &&
    networkPrefix === MINAMOTO_NETWORK_PREFIX);
