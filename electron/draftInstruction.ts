import {
  getInstalledIrohaJsNativeBinding,
  installGlobalIrohaJsNativeBinding,
} from "./irohaJsNativeDir";

/** One unsigned instruction as every Torii draft route returns it. */
export interface DraftInstruction {
  wire_id: string;
  payload_hex: string;
}

type WirePairDecoder = (
  wireId: string,
  framedPayload: Uint8Array,
  networkPrefix: number,
) => string;

/**
 * Decodes the exact (wire_id, payload_hex) pair from a Torii draft.
 *
 * `payload_hex` frames the concrete instruction, not an `InstructionBox`, so
 * `noritoDecodeInstruction` cannot read it. The native decoder requires the
 * canonical frame for that wire ID and a lossless JSON round trip, which lets
 * the reviewed value be signed.
 */
export const decodeDraftInstruction = (
  draft: DraftInstruction,
  networkPrefix: number,
): unknown => {
  const native =
    getInstalledIrohaJsNativeBinding() ??
    installGlobalIrohaJsNativeBinding(import.meta.url);
  const decode = native.instructionJsonFromWirePair as WirePairDecoder;
  return JSON.parse(
    decode(draft.wire_id, Buffer.from(draft.payload_hex, "hex"), networkPrefix),
    (_key, value: unknown) => {
      if (typeof value === "number" && !Number.isSafeInteger(value)) {
        throw new Error("Draft instruction contains an inexact number.");
      }
      return value;
    },
  );
};
