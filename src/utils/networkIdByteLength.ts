// A NetworkId is the 32-byte genesis block hash. The current SDK publishes
// its static BYTE_LENGTH property on the NetworkId class through a statement it
// marks `/* @__PURE__ */`, so the bundler drops that assignment from the
// Electron preload and renderer builds, where the property reads as undefined.
// Wallet code compares against this constant instead;
// tests/networkIdByteLength.spec.ts keeps it equal to the SDK value and keeps
// the bundler-dropped static out of wallet sources.
export const NETWORK_ID_BYTE_LENGTH = 32;
