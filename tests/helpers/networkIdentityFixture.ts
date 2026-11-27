/**
 * TAIRA identity observed after the 2026-10-11 reset. Tests use it only as a
 * realistic canonical literal; the wallet itself pins nothing at build time.
 */
export const TEST_TAIRA_NETWORK_ID =
  "hash:5C3E66C94E079079FF4FC46F59810B9C4EC7B2646DD45CE937831C0FDCE20C9B#44D9";
export const TEST_TAIRA_GENESIS_HASH =
  "5c3e66c94e079079ff4fc46f59810b9c4ec7b2646dd45ce937831c0fdce20c9b";
/** Identity observed before the reset (the former release pin). */
export const TEST_PREVIOUS_TAIRA_NETWORK_ID =
  "hash:82531CE8EAE8BFF6BEECA4698BFD13A3BC8BEC5F0EE0D23D428C97FC17AB0F3B#3E94";

export const accountIdentityEvidence = (networkId = TEST_TAIRA_NETWORK_ID) => [
  {
    source: "account-capabilities-v1" as const,
    identity: { networkId, networkPrefix: 369 },
    observedAtMs: 1,
  },
];
