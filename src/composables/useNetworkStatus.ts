import { computed } from "vue";
import { CHAIN_PRESETS } from "@/constants/chains";
import { useAppI18n } from "@/composables/useAppI18n";
import { useEndpointStore } from "@/stores/endpoint";
import { useSessionStore } from "@/stores/session";

export type NetworkStatusTone = "ok" | "pending" | "warning" | "danger";

/**
 * One user-facing reading of the endpoint inspection, shared by the header
 * chip and Settings. It only describes state; it never inspects or changes
 * the connection itself.
 */
export const useNetworkStatus = () => {
  const session = useSessionStore();
  const endpoint = useEndpointStore();
  const { t } = useAppI18n();

  const activePreset = computed(() =>
    CHAIN_PRESETS.find(
      (preset) =>
        preset.connection.toriiUrl === session.connection.toriiUrl &&
        preset.connection.networkId === session.connection.networkId &&
        preset.connection.networkPrefix === session.connection.networkPrefix,
    ),
  );

  const networkName = computed(() =>
    activePreset.value ? t(activePreset.value.label) : t("Custom endpoint"),
  );

  const tone = computed<NetworkStatusTone>(() => {
    if (endpoint.state !== "ready") return "pending";
    if (endpoint.accessMode === "offline") return "danger";
    return endpoint.writeAllowed ? "ok" : "warning";
  });

  const statusLabel = computed(() => {
    if (endpoint.state === "checking") return t("Checking…");
    if (endpoint.state !== "ready") return t("Not checked");
    if (endpoint.accessMode === "offline") return t("Offline");
    return endpoint.writeAllowed ? t("Connected") : t("Sending paused");
  });

  const summary = computed(
    () =>
      `${t("Network: {name}", { name: networkName.value })} · ${statusLabel.value}`,
  );

  return { activePreset, networkName, tone, statusLabel, summary };
};
