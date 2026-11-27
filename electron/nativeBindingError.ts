/**
 * Rethrow a failed native SDK binding unchanged. Response decoders catch SDK
 * errors to report malformed endpoint data; a binding that failed to load is
 * a wallet fault and must not be reported as (or hidden behind) one.
 */
export const rethrowNativeBindingError = (error: unknown): void => {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "ERR_IROHA_NATIVE_BINDING"
  ) {
    throw error;
  }
};
