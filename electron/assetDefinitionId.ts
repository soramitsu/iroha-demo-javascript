import { normalizeAssetDefinitionId } from "@iroha/iroha-js";

export const normalizeCanonicalAssetDefinitionId = (
  value: unknown,
  label = "assetDefinitionId",
): string => normalizeAssetDefinitionId(String(value ?? ""), label);
